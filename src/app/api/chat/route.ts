import { NextRequest, NextResponse } from 'next/server';
import { readFileSync } from 'fs';
import { join } from 'path';

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      message,
      history = [],
      analysisContext,
    }: {
      message: string;
      history: ChatTurn[];
      analysisContext: string;
    } = body;

    if (!message?.trim()) {
      return NextResponse.json({ error: 'No message provided' }, { status: 400 });
    }

    if (!analysisContext?.trim()) {
      return NextResponse.json(
        { error: 'No analysis context — run an analysis first' },
        { status: 400 }
      );
    }

    const API_KEY = process.env.GENERATIVE_API_KEY;
    const modelName = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    // ── Mock response when no API key ────────────────────────────────
    if (!API_KEY) {
      console.log('⚠️  No API key — returning mock chat response');
      const mockReply = generateMockReply(message);
      return NextResponse.json({ reply: mockReply });
    }

    // ── Load system prompt ───────────────────────────────────────────
    let systemPrompt: string;
    try {
      const promptPath = join(process.cwd(), 'src/prompts/chat-system.txt');
      systemPrompt = readFileSync(promptPath, 'utf-8');
    } catch {
      return NextResponse.json(
        { error: 'Chat prompt file not found' },
        { status: 500 }
      );
    }

    // Inject the analysis context into the system prompt
    systemPrompt = systemPrompt.replace('{ANALYSIS_CONTEXT}', analysisContext);

    // ── Build Gemini conversation ────────────────────────────────────
    // Gemini uses contents[] with role: "user" | "model"
    const contents: { role: string; parts: { text: string }[] }[] = [];

    // System instruction as first user message + model acknowledgement
    contents.push({
      role: 'user',
      parts: [{ text: systemPrompt }],
    });
    contents.push({
      role: 'model',
      parts: [
        {
          text: "I'm ready to help you understand your spending and offer personalized advice. What would you like to know?",
        },
      ],
    });

    // Append conversation history (limit to last 10 turns)
    const recentHistory = history.slice(-10);
    for (const turn of recentHistory) {
      contents.push({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.content }],
      });
    }

    // Append the new user message
    contents.push({
      role: 'user',
      parts: [{ text: message }],
    });

    // ── Call Gemini ──────────────────────────────────────────────────
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;

    const resp = await fetch(`${endpoint}?key=${API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      console.error(`Gemini chat error (${resp.status}):`, errText);
      return NextResponse.json(
        { error: 'AI service error', details: errText },
        { status: 502 }
      );
    }

    const aiResp = await resp.json();
    const reply =
      aiResp?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "I'm sorry, I couldn't generate a response. Please try again.";

    return NextResponse.json({ reply });
  } catch (err) {
    console.error('Server error in /api/chat:', err);
    return NextResponse.json(
      { error: 'Server error', details: String(err) },
      { status: 500 }
    );
  }
}

/** Generate a realistic mock response for development without an API key. */
function generateMockReply(message: string): string {
  const msg = message.toLowerCase();

  if (msg.includes('groceries') || msg.includes('grocery')) {
    return `**Groceries Breakdown**\n\nYour grocery spending has been steadily increasing — from **$580.20** in the first period to **$740.60** at its peak. The main drivers are:\n\n- **Loblaws** — consistently your biggest grocery expense\n- **Costco** — large bulk purchases appearing every other month\n- **Farm Boy** — premium groceries adding up\n\n**Recommendation:** Try meal planning on Sundays and sticking to a $150/week grocery budget. Shifting more shopping to No Frills or Costco (in bulk) could save you **$80-120/month**.`;
  }

  if (msg.includes('dining') || msg.includes('restaurant') || msg.includes('eating out')) {
    return `**Dining Analysis**\n\nDining is your most **volatile category**, ranging from $320.50 to $530.00 across periods. The biggest culprits:\n\n- **Uber Eats / DoorDash / Skip** — delivery fees add 20-30% to each order\n- **The Keg** — appears regularly at $95-120 per visit\n\nIf you reduced delivery app usage from ~3x/week to 1x and cooked those meals instead, you'd save approximately **$200-250/month**. That's $2,400-3,000/year that could go straight into investments.`;
  }

  if (msg.includes('invest') || msg.includes('save') || msg.includes('tfsa') || msg.includes('ready')) {
    return `**Investment Readiness Assessment**\n\nBased on your spending patterns, you're in a reasonable position to start investing. Here's what I see:\n\n- Your average monthly spending is around **$1,700**\n- There are clear areas to cut: dining delivery ($150-200), entertainment spikes ($50-80), and grocery optimization ($80-120)\n- **Realistic monthly savings: $350-500**\n\n**Recommended next steps:**\n1. Open a **Wealthsimple TFSA** if you haven't already\n2. Set up a $400/month automatic transfer on payday\n3. Start with a diversified ETF portfolio (e.g., XEQT or VGRO)\n4. Review and increase the amount quarterly as you optimize spending`;
  }

  if (msg.includes('cut') || msg.includes('reduce') || msg.includes('save money')) {
    return `**Top 3 Ways to Cut Costs**\n\n1. **Delivery apps → Cook at home** — You're spending $300-400/month on Uber Eats, DoorDash, and Skip combined. Cutting to 1x/week saves **$200+/month**\n\n2. **Grocery store switch** — Shifting from Farm Boy/Loblaws to No Frills for staples while keeping Costco for bulk could save **$100/month**\n\n3. **Subscription audit** — Your subscriptions crept from $42.99 to $55.99. Review whether you need both Netflix + YouTube Premium + Game Pass. Cutting one saves **$13-22/month**\n\n**Total potential savings: $313-420/month** — that's nearly $5,000/year.`;
  }

  return `Great question! Based on your spending data across ${6} periods, here are a few things I notice:\n\n- Your **total spending** has been relatively stable but with some notable category shifts\n- **Groceries** and **Dining** consistently make up over 60% of your spending\n- There are opportunities to optimize in delivery services and subscriptions\n\nWould you like me to dive deeper into any specific category, period, or give you a savings plan?`;
}
