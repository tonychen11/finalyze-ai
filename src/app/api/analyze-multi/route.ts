import { NextRequest, NextResponse } from 'next/server';
import { parseCSV } from '@/utils/csvParser';
import { withCache } from '@/utils/apiCache';
import { readFileSync } from 'fs';
import * as XLSX from 'xlsx';
import { join } from 'path';
import {
  SingleFileResult,
  AISummary,
} from '@/types';
import {
  derivePeriodLabel,
  aggregateResults,
  buildSynthesisSummary,
} from '@/utils/aggregator';

// ── Helpers ─────────────────────────────────────────────────────────────

/** Convert an uploaded File (csv or xlsx) to a UTF-8 CSV string. */
async function fileToCSV(file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const isExcel =
    /\.xls(x)?$/i.test(file.name) ||
    (file.type || '').includes('spreadsheet') ||
    (file.type || '').includes('excel');

  if (isExcel) {
    const wb = XLSX.read(buffer, { type: 'buffer' });
    return XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]);
  }
  return buffer.toString('utf-8');
}

/** Call Gemini with the per-file analysis prompt (with cache). Returns the parsed JSON or null. */
async function analyzeOneFile(
  csvContent: string,
  totalSpending: number,
  apiKey: string,
  modelName: string,
  promptTemplate: string
): Promise<any | null> {
  return withCache(csvContent, 'multi-file-analysis', async () => {
    const finalPrompt = promptTemplate.replace(
      /{CONTROL_TOTAL}/g,
      `$${totalSpending.toFixed(2)}`
    );

    const fileBase64 = Buffer.from(csvContent).toString('base64');

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;

    const body = {
      contents: [
        {
          parts: [
            { text: finalPrompt },
            { inlineData: { mimeType: 'text/csv', data: fileBase64 } },
          ],
        },
      ],
    };

    const resp = await fetch(`${endpoint}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      console.error(`Gemini error (${resp.status}):`, errText);
      return null;
    }

    const aiResp = await resp.json();
    const text = aiResp?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    try {
      return JSON.parse(jsonMatch[0]);
    } catch {
      // Attempt cleanup
      let cleaned = jsonMatch[0]
        .replace(/'([^']*)':/g, '"$1":')
        .replace(/\n/g, '\\n');
      try {
        return JSON.parse(cleaned);
      } catch {
        return null;
      }
    }
  });
}

/** Call Gemini with the trend synthesis prompt (with cache). */
async function synthesizeTrends(
  synthesisSummary: string,
  periodCount: number,
  apiKey: string,
  modelName: string
): Promise<AISummary> {
  const fallback: AISummary = {
    summary: 'Unable to generate trend analysis.',
    insights: [],
    recommendations: [],
  };

  return withCache(synthesisSummary, 'trend-synthesis', async () => {
    let promptTemplate: string;
    try {
      const promptPath = join(process.cwd(), 'src/prompts/trend-synthesis.txt');
      promptTemplate = readFileSync(promptPath, 'utf-8');
    } catch {
      console.error('Could not load trend-synthesis prompt');
      return fallback;
    }

    const finalPrompt = promptTemplate
      .replace(/{PERIOD_COUNT}/g, String(periodCount))
      .replace(/{AGGREGATED_DATA}/g, synthesisSummary);

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;

    const body = {
      contents: [{ parts: [{ text: finalPrompt }] }],
    };

    try {
      const resp = await fetch(`${endpoint}?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!resp.ok) return fallback;

      const aiResp = await resp.json();
      const text = aiResp?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) return fallback;

      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return fallback;

      const parsed = JSON.parse(jsonMatch[0]);
      return {
        summary: parsed.summary || fallback.summary,
        insights: parsed.insights || [],
        recommendations: parsed.recommendations || [],
      };
    } catch (err) {
      console.error('Synthesis call failed:', err);
      return fallback;
    }
  });
}

// ── Route handler ───────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();

    // Collect all uploaded files (field name = "files")
    const files: File[] = [];
    for (const [key, value] of formData.entries()) {
      if ((key === 'files' || key === 'file') && value instanceof File) {
        files.push(value);
      }
    }

    if (files.length === 0) {
      return NextResponse.json({ error: 'No files uploaded' }, { status: 400 });
    }

    console.log(`📂 Multi-analyze: received ${files.length} file(s)`);

    // ── Config ────────────────────────────────────────────────────────
    const API_KEY = process.env.GENERATIVE_API_KEY;
    const modelName = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    // Load per-file analysis prompt
    let promptTemplate = '';
    const promptSource = process.env.PROMPT_SOURCE || 'file';
    if (promptSource === 'env') {
      promptTemplate = (process.env.GEMINI_PROMPT || '').replace(/\\n/g, '\n').replace(/\\"/g, '"');
    } /*else {
      try {
        promptTemplate = readFileSync(
          join(process.cwd(), 'src/prompts/gemini-analysis.txt'),
          'utf-8'
        );
      } catch {
        return NextResponse.json(
          { error: 'Configuration error: prompt file not found' },
          { status: 500 }
        );
      }
    }*/

    // ── Process each file ─────────────────────────────────────────────
    // Convert all files to CSV first
    const csvContents: { file: File; csv: string }[] = [];
    for (const file of files) {
      try {
        const csv = await fileToCSV(file);
        csvContents.push({ file, csv });
      } catch (err) {
        console.error(`Failed to read ${file.name}:`, err);
        return NextResponse.json(
          { error: `Failed to parse file: ${file.name}` },
          { status: 400 }
        );
      }
    }

    // Parse CSVs locally (fast, no AI)
    const localResults = csvContents.map(({ file, csv }) => ({
      file,
      csv,
      parsed: parseCSV(csv),
    }));

    // If no API key, return mocked multi-file response
    if (!API_KEY) {
      console.log('⚠️  No API key — returning mocked multi-file response');

      // Realistic varied mock data per file to demonstrate trend analysis
      const mockCategoryProfiles = [
        [
          { name: 'Groceries', value: 580.20 },
          { name: 'Dining', value: 320.50 },
          { name: 'Transportation', value: 145.00 },
          { name: 'Shopping', value: 210.75 },
          { name: 'Utilities & Bills', value: 189.99 },
          { name: 'Entertainment', value: 95.00 },
          { name: 'Health & Wellness', value: 60.00 },
          { name: 'Subscriptions', value: 42.99 },
        ],
        [
          { name: 'Groceries', value: 620.80 },
          { name: 'Dining', value: 410.25 },
          { name: 'Transportation', value: 155.50 },
          { name: 'Shopping', value: 345.00 },
          { name: 'Utilities & Bills', value: 189.99 },
          { name: 'Entertainment', value: 150.00 },
          { name: 'Health & Wellness', value: 60.00 },
          { name: 'Subscriptions', value: 42.99 },
        ],
        [
          { name: 'Groceries', value: 710.40 },
          { name: 'Dining', value: 485.75 },
          { name: 'Transportation', value: 130.00 },
          { name: 'Shopping', value: 275.50 },
          { name: 'Utilities & Bills', value: 199.99 },
          { name: 'Entertainment', value: 220.00 },
          { name: 'Health & Wellness', value: 60.00 },
          { name: 'Subscriptions', value: 55.99 },
        ],
        [
          { name: 'Groceries', value: 690.10 },
          { name: 'Dining', value: 530.00 },
          { name: 'Transportation', value: 165.00 },
          { name: 'Shopping', value: 190.25 },
          { name: 'Utilities & Bills', value: 199.99 },
          { name: 'Entertainment', value: 180.00 },
          { name: 'Health & Wellness', value: 85.00 },
          { name: 'Subscriptions', value: 55.99 },
        ],
        [
          { name: 'Groceries', value: 740.60 },
          { name: 'Dining', value: 395.25 },
          { name: 'Transportation', value: 180.00 },
          { name: 'Shopping', value: 420.00 },
          { name: 'Utilities & Bills', value: 209.99 },
          { name: 'Entertainment', value: 110.00 },
          { name: 'Health & Wellness', value: 120.00 },
          { name: 'Subscriptions', value: 55.99 },
        ],
        [
          { name: 'Groceries', value: 680.30 },
          { name: 'Dining', value: 460.50 },
          { name: 'Transportation', value: 200.00 },
          { name: 'Shopping', value: 310.75 },
          { name: 'Utilities & Bills', value: 209.99 },
          { name: 'Entertainment', value: 175.00 },
          { name: 'Health & Wellness', value: 60.00 },
          { name: 'Subscriptions', value: 55.99 },
        ],
      ];

      const mockMonthLabels = [
        'October 2025', 'November 2025', 'December 2025',
        'January 2026', 'February 2026', 'March 2026',
      ];

      // Mock categorized transactions for each profile
      const mockCategorizedTransactions = [
        {
          'Groceries': [{name:'Loblaws',amount:185.40},{name:'No Frills',amount:142.30},{name:'Farm Boy',amount:132.50},{name:'Metro',amount:120.00}],
          'Dining': [{name:'Tim Hortons',amount:48.50},{name:'Uber Eats',amount:87.25},{name:'The Keg',amount:95.00},{name:'Chipotle',amount:89.75}],
          'Transportation': [{name:'Presto',amount:85.00},{name:'Uber',amount:42.00},{name:'Shell Gas',amount:18.00}],
          'Shopping': [{name:'Amazon',amount:110.75},{name:'Best Buy',amount:65.00},{name:'Indigo',amount:35.00}],
          'Utilities & Bills': [{name:'Bell',amount:89.99},{name:'Toronto Hydro',amount:65.00},{name:'Enbridge Gas',amount:35.00}],
          'Entertainment': [{name:'Netflix',amount:22.99},{name:'Cineplex',amount:32.50},{name:'Spotify',amount:11.99},{name:'Steam',amount:27.52}],
          'Health & Wellness': [{name:'Shoppers Drug Mart',amount:35.00},{name:'Rexall Pharmacy',amount:25.00}],
          'Subscriptions': [{name:'iCloud+',amount:12.99},{name:'ChatGPT Plus',amount:27.00},{name:'Adobe CC',amount:3.00}],
        },
        {
          'Groceries': [{name:'Loblaws',amount:210.00},{name:'Costco',amount:175.30},{name:'No Frills',amount:135.50},{name:'Metro',amount:100.00}],
          'Dining': [{name:'Skip The Dishes',amount:115.25},{name:'DoorDash',amount:95.00},{name:'Popeyes',amount:65.00},{name:'Swiss Chalet',amount:75.00},{name:'Tim Hortons',amount:60.00}],
          'Transportation': [{name:'Presto',amount:85.00},{name:'Uber',amount:55.50},{name:'Esso',amount:15.00}],
          'Shopping': [{name:'Amazon',amount:195.00},{name:'IKEA',amount:85.00},{name:'Winners',amount:65.00}],
          'Utilities & Bills': [{name:'Bell',amount:89.99},{name:'Toronto Hydro',amount:62.00},{name:'Enbridge Gas',amount:38.00}],
          'Entertainment': [{name:'Cineplex',amount:45.00},{name:'Rec Room',amount:55.00},{name:'Netflix',amount:22.99},{name:'Spotify',amount:11.99},{name:'Game Pass',amount:15.02}],
          'Health & Wellness': [{name:'Shoppers Drug Mart',amount:40.00},{name:'Rexall Pharmacy',amount:20.00}],
          'Subscriptions': [{name:'iCloud+',amount:12.99},{name:'ChatGPT Plus',amount:27.00},{name:'Adobe CC',amount:3.00}],
        },
        {
          'Groceries': [{name:'Costco',amount:245.00},{name:'Loblaws',amount:195.40},{name:'Farm Boy',amount:155.00},{name:'T&T',amount:115.00}],
          'Dining': [{name:'Uber Eats',amount:145.75},{name:'The Keg',amount:120.00},{name:'Chipotle',amount:95.00},{name:'Tim Hortons',amount:65.00},{name:'A&W',amount:60.00}],
          'Transportation': [{name:'Presto',amount:85.00},{name:'Uber',amount:30.00},{name:'Petro-Canada',amount:15.00}],
          'Shopping': [{name:'Amazon',amount:145.50},{name:'Best Buy',amount:85.00},{name:'Uniqlo',amount:45.00}],
          'Utilities & Bills': [{name:'Bell',amount:89.99},{name:'Toronto Hydro',amount:72.00},{name:'Enbridge Gas',amount:38.00}],
          'Entertainment': [{name:'Ticketmaster',amount:120.00},{name:'Cineplex',amount:35.00},{name:'Netflix',amount:22.99},{name:'Spotify',amount:11.99},{name:'PlayStation Store',amount:30.02}],
          'Health & Wellness': [{name:'Shoppers Drug Mart',amount:35.00},{name:'Rexall Pharmacy',amount:25.00}],
          'Subscriptions': [{name:'iCloud+',amount:12.99},{name:'ChatGPT Plus',amount:27.00},{name:'Adobe CC',amount:13.00},{name:'YouTube Premium',amount:3.00}],
        },
        {
          'Groceries': [{name:'Loblaws',amount:220.10},{name:'Metro',amount:175.00},{name:'No Frills',amount:155.00},{name:'Farm Boy',amount:140.00}],
          'Dining': [{name:'DoorDash',amount:165.00},{name:'Skip The Dishes',amount:125.00},{name:'The Keg',amount:110.00},{name:'Tim Hortons',amount:70.00},{name:'Popeyes',amount:60.00}],
          'Transportation': [{name:'Presto',amount:85.00},{name:'Uber',amount:55.00},{name:'Shell Gas',amount:25.00}],
          'Shopping': [{name:'Amazon',amount:95.25},{name:'Canadian Tire',amount:55.00},{name:'Dollarama',amount:40.00}],
          'Utilities & Bills': [{name:'Bell',amount:89.99},{name:'Toronto Hydro',amount:72.00},{name:'Enbridge Gas',amount:38.00}],
          'Entertainment': [{name:'Cineplex',amount:65.00},{name:'Dave & Busters',amount:55.00},{name:'Netflix',amount:22.99},{name:'Spotify',amount:11.99},{name:'Game Pass',amount:25.02}],
          'Health & Wellness': [{name:'GoodLife Fitness',amount:49.99},{name:'Shoppers Drug Mart',amount:35.01}],
          'Subscriptions': [{name:'iCloud+',amount:12.99},{name:'ChatGPT Plus',amount:27.00},{name:'Adobe CC',amount:13.00},{name:'YouTube Premium',amount:3.00}],
        },
        {
          'Groceries': [{name:'Costco',amount:265.00},{name:'Loblaws',amount:205.60},{name:'T&T',amount:155.00},{name:'No Frills',amount:115.00}],
          'Dining': [{name:'Uber Eats',amount:125.25},{name:'Swiss Chalet',amount:85.00},{name:'Tim Hortons',amount:75.00},{name:'Chipotle',amount:65.00},{name:'McDonald\'s',amount:45.00}],
          'Transportation': [{name:'Presto',amount:85.00},{name:'Uber',amount:65.00},{name:'Esso',amount:30.00}],
          'Shopping': [{name:'Amazon',amount:220.00},{name:'Best Buy',amount:115.00},{name:'IKEA',amount:85.00}],
          'Utilities & Bills': [{name:'Bell',amount:89.99},{name:'Toronto Hydro',amount:78.00},{name:'Enbridge Gas',amount:42.00}],
          'Entertainment': [{name:'Cineplex',amount:45.00},{name:'Netflix',amount:22.99},{name:'Spotify',amount:11.99},{name:'Steam',amount:30.02}],
          'Health & Wellness': [{name:'GoodLife Fitness',amount:49.99},{name:'Shoppers Drug Mart',amount:45.01},{name:'Rexall Pharmacy',amount:25.00}],
          'Subscriptions': [{name:'iCloud+',amount:12.99},{name:'ChatGPT Plus',amount:27.00},{name:'Adobe CC',amount:13.00},{name:'YouTube Premium',amount:3.00}],
        },
        {
          'Groceries': [{name:'Loblaws',amount:215.30},{name:'Metro',amount:175.00},{name:'Farm Boy',amount:165.00},{name:'No Frills',amount:125.00}],
          'Dining': [{name:'DoorDash',amount:135.50},{name:'The Keg',amount:110.00},{name:'Uber Eats',amount:95.00},{name:'Tim Hortons',amount:65.00},{name:'A&W',amount:55.00}],
          'Transportation': [{name:'Presto',amount:85.00},{name:'Uber',amount:75.00},{name:'Shell Gas',amount:40.00}],
          'Shopping': [{name:'Amazon',amount:165.75},{name:'Winners',amount:85.00},{name:'Canadian Tire',amount:60.00}],
          'Utilities & Bills': [{name:'Bell',amount:89.99},{name:'Toronto Hydro',amount:78.00},{name:'Enbridge Gas',amount:42.00}],
          'Entertainment': [{name:'Ticketmaster',amount:95.00},{name:'Cineplex',amount:35.00},{name:'Netflix',amount:22.99},{name:'Spotify',amount:11.99},{name:'Game Pass',amount:10.02}],
          'Health & Wellness': [{name:'Shoppers Drug Mart',amount:35.00},{name:'Rexall Pharmacy',amount:25.00}],
          'Subscriptions': [{name:'iCloud+',amount:12.99},{name:'ChatGPT Plus',amount:27.00},{name:'Adobe CC',amount:13.00},{name:'YouTube Premium',amount:3.00}],
        },
      ];

      const mockInsights = [
        [
          'Groceries accounted for 35% of total spending at $580.20.',
          'Dining out cost $320.50 — relatively modest this period.',
          'Subscription costs remained low at $42.99.',
        ],
        [
          'Shopping surged 64% to $345.00 compared to the prior period.',
          'Dining spend increased 28% to $410.25.',
          'Grocery costs edged up slightly to $620.80.',
        ],
        [
          'Entertainment spending jumped 47% to $220.00.',
          'Groceries hit a new high at $710.40 (+14% from last period).',
          'Subscription costs increased to $55.99 with a new service added.',
        ],
        [
          'Dining reached its peak at $530.00 — a 9% increase.',
          'Shopping dropped 31% to $190.25, a positive correction.',
          'Health & Wellness increased to $85.00 with a new gym membership.',
        ],
        [
          'Shopping rebounded sharply to $420.00 (+121% from last period).',
          'Groceries continued climbing to $740.60.',
          'Health spending jumped to $120.00 with pharmacy visits.',
        ],
        [
          'Transportation reached $200.00 — the highest across all periods.',
          'Dining stabilized at $460.50 after last period\'s dip.',
          'Grocery spending eased slightly to $680.30.',
        ],
      ];

      const mockRecommendations = [
        [
          'Set a monthly grocery budget of $600 to prevent creep.',
          'Consider cooking at home 2 more nights per week to reduce dining costs.',
          'Review subscriptions quarterly — you\'re paying for services you may not use.',
        ],
        [
          'Shopping is trending up — try a 48-hour rule before non-essential purchases.',
          'Your dining increase may reflect social commitments — set a dining-out cap of $350.',
          'Grocery costs are stable, which is good. Lock in this routine.',
        ],
        [
          'Entertainment jumped significantly — set a $150/month cap.',
          'Groceries are climbing steadily — try meal planning to stay under $650.',
          'Audit subscriptions: the new $55.99 tier — is the upgrade worth it?',
        ],
        [
          'Dining at $530 is high — batch-cooking weekday lunches could save $150+/month.',
          'Great job reducing shopping spend — maintain this discipline.',
          'The gym membership is a good investment — keep prioritizing health.',
        ],
        [
          'Shopping relapse to $420 — consider unsubscribing from retail newsletters.',
          'Health costs rising — check if your employer offers a health spending account.',
          'Grocery spend keeps climbing — compare prices across stores with Flipp or Reebee.',
        ],
        [
          'Transportation at $200 — is a transit pass cheaper than per-trip payments?',
          'Overall spending is stabilizing — you could redirect $400/month to investing.',
          'Consider a high-interest savings account for your emergency fund.',
        ],
      ];

      const perFile: SingleFileResult[] = localResults.map(({ file, parsed }, index) => {
        const profileIdx = index % mockCategoryProfiles.length;
        const categories = mockCategoryProfiles[profileIdx];
        const mockTotal = categories.reduce((sum, c) => sum + c.value, 0);

        // Use real parsed data if available, fall back to mock period label
        const periodLabel = parsed.monthlySpending.length > 0
          ? derivePeriodLabel(parsed.monthlySpending, file.name)
          : mockMonthLabels[profileIdx];

        return {
          fileName: file.name,
          periodLabel,
          categorySpending: categories,
          categorizedTransactions: mockCategorizedTransactions[profileIdx],
          monthlySpending: parsed.monthlySpending.length > 0
            ? parsed.monthlySpending
            : [{ name: periodLabel, spending: mockTotal }],
          dailySpending: parsed.dailySpending,
          weeklySpending: parsed.weeklySpending,
          totalSpending: parsed.totalSpending > 0 ? parsed.totalSpending : mockTotal,
          transactionCount: parsed.transactionCount > 0 ? parsed.transactionCount : 45 + index * 8,
          aiSummary: {
            summary: `In ${periodLabel}, total spending was $${mockTotal.toFixed(2)} across ${categories.length} categories. Groceries and Dining were the top two expense categories.`,
            insights: mockInsights[profileIdx],
            recommendations: mockRecommendations[profileIdx],
          },
        };
      });

      const agg = aggregateResults(perFile);
      return NextResponse.json({
        mocked: true,
        ...agg,
        trendSummary: {
          summary: `Over ${perFile.length} periods, total spending was $${agg.totalSpending.toFixed(2)} across ${agg.transactionCount} transactions. Groceries and Dining consistently dominated spending, with Dining showing the most volatility — ranging from $320.50 to $530.00 across periods.`,
          insights: [
            `Grocery spending increased ${((740.60 - 580.20) / 580.20 * 100).toFixed(1)}% from the first to the fifth period, suggesting steady lifestyle inflation.`,
            `Dining fluctuated significantly — peaking at $530.00 before correcting to $395.25, indicating inconsistent habits.`,
            `Subscriptions quietly increased 30% from $42.99 to $55.99. Small recurring costs compound over time.`,
          ],
          recommendations: [
            'Your grocery trend suggests lifestyle inflation — consider setting a hard cap at $650/month and meal-planning weekly.',
            'Dining is your most volatile category. A fixed weekly dining budget of $100 would save ~$150/month on average.',
            'You could realistically invest $350–500/month based on your spending patterns. Consider automating transfers to a Wealthsimple TFSA.',
          ],
        },
      });
    }

    // ── Parallel AI calls per file ───────────────────────────────────
    console.log(`🚀 Launching ${localResults.length} parallel Gemini calls...`);

    const aiPromises = localResults.map(async ({ file, csv, parsed }) => {
      const aiResult = await analyzeOneFile(
        csv,
        parsed.totalSpending,
        API_KEY,
        modelName,
        promptTemplate
      );

      const aiSummary: AISummary = aiResult
        ? {
            summary: aiResult.summary || '',
            insights: aiResult.insights || [],
            recommendations: aiResult.recommendations || [],
          }
        : {
            summary: `Analysis failed for ${file.name}`,
            insights: [],
            recommendations: [],
          };

      const categorySpending = aiResult?.categorySpending || [];
      const categorizedTransactions = aiResult?.categorizedTransactions || {};

      const result: SingleFileResult = {
        fileName: file.name,
        periodLabel: derivePeriodLabel(parsed.monthlySpending, file.name),
        categorySpending,
        categorizedTransactions,
        monthlySpending: parsed.monthlySpending,
        dailySpending: parsed.dailySpending,
        weeklySpending: parsed.weeklySpending,
        totalSpending: parsed.totalSpending,
        transactionCount: parsed.transactionCount,
        aiSummary,
      };

      return result;
    });

    const perFile = await Promise.all(aiPromises);
    console.log(`✅ All ${perFile.length} file analyses complete`);

    // ── Aggregate in TypeScript ──────────────────────────────────────
    const agg = aggregateResults(perFile);

    // ── Synthesis AI call (only if >1 file) ─────────────────────────
    let trendSummary: AISummary;
    if (perFile.length > 1) {
      console.log('🔮 Running trend synthesis...');
      const synthData = buildSynthesisSummary(agg);
      trendSummary = await synthesizeTrends(
        synthData,
        perFile.length,
        API_KEY,
        modelName
      );
      console.log('✅ Trend synthesis complete');
    } else {
      // Single file — just use that file's summary
      trendSummary = perFile[0].aiSummary;
    }

    return NextResponse.json({
      mocked: false,
      ...agg,
      trendSummary,
    });
  } catch (err) {
    console.error('Server error in /api/analyze-multi:', err);
    return NextResponse.json(
      { error: 'Server error', details: String(err) },
      { status: 500 }
    );
  }
}
