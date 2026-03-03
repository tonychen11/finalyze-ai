'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChatMessage, SuggestedPrompt, ClickContext, MultiFileAnalysisResult } from '@/types';
import { buildChatContext, generateSuggestedPrompts } from '@/utils/chatContext';

interface ChatDrawerProps {
  result: MultiFileAnalysisResult;
  /** When set, auto-opens the drawer and pre-fills this question */
  pendingQuestion?: { text: string; clickContext?: ClickContext } | null;
  onPendingHandled?: () => void;
}

let messageIdCounter = 0;
function nextId() {
  return `msg-${++messageIdCounter}-${Date.now()}`;
}

const ChatDrawer: React.FC<ChatDrawerProps> = ({
  result,
  pendingQuestion,
  onPendingHandled,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Build analysis context once (stable across renders)
  const analysisContext = useRef(buildChatContext(result)).current;
  const suggestedPrompts = useRef(generateSuggestedPrompts(result)).current;

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus input when drawer opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [isOpen]);

  // Handle pending questions from click-to-ask
  useEffect(() => {
    if (pendingQuestion?.text) {
      setIsOpen(true);
      // Small delay so drawer opens first
      setTimeout(() => {
        sendMessage(pendingQuestion.text, pendingQuestion.clickContext);
        onPendingHandled?.();
      }, 350);
    }
  }, [pendingQuestion]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendMessage = useCallback(
    async (text: string, clickContext?: ClickContext) => {
      if (!text.trim() || isLoading) return;

      const userMsg: ChatMessage = {
        id: nextId(),
        role: 'user',
        content: text.trim(),
        clickContext,
        timestamp: Date.now(),
      };

      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setIsLoading(true);

      try {
        const history = [...messages, userMsg].map((m) => ({
          role: m.role,
          content: m.content,
        }));

        const resp = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text.trim(),
            history: history.slice(0, -1), // everything except current
            analysisContext,
          }),
        });

        const json = await resp.json();

        const assistantMsg: ChatMessage = {
          id: nextId(),
          role: 'assistant',
          content: json.reply || json.error || 'Sorry, something went wrong.',
          timestamp: Date.now(),
        };

        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            role: 'assistant',
            content: 'Network error — please try again.',
            timestamp: Date.now(),
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [messages, isLoading, analysisContext]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleChipClick = (prompt: SuggestedPrompt) => {
    sendMessage(prompt.question, prompt.clickContext);
  };

  return (
    <>
      {/* Floating chat button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            backgroundColor: '#2563eb',
            color: 'white',
            border: 'none',
            cursor: 'pointer',
            boxShadow: '0 4px 16px rgba(37, 99, 235, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.2s ease',
            zIndex: 50,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'scale(1.08)';
            e.currentTarget.style.boxShadow = '0 6px 20px rgba(37, 99, 235, 0.5)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'scale(1)';
            e.currentTarget.style.boxShadow = '0 4px 16px rgba(37, 99, 235, 0.4)';
          }}
          title="Ask AI about your finances"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        </button>
      )}

      {/* Drawer backdrop */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.2)',
            zIndex: 50,
            transition: 'opacity 0.3s ease',
          }}
        />
      )}

      {/* Drawer panel */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: '420px',
          maxWidth: '100vw',
          transform: isOpen ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          zIndex: 51,
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '-4px 0 24px rgba(0, 0, 0, 0.12)',
        }}
        className="bg-white dark:bg-slate-900"
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid',
            flexShrink: 0,
          }}
          className="border-slate-200 dark:border-slate-700"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }} className="text-slate-900 dark:text-white">
                Ask Finalyze AI
              </h3>
              <p style={{ margin: 0, fontSize: '12px' }} className="text-slate-500 dark:text-slate-400">
                Powered by Gemini
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '4px',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Messages area */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '16px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {/* Empty state with suggested prompts */}
          {messages.length === 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingTop: '8px' }}>
              <p
                style={{ fontSize: '14px', lineHeight: '1.5', margin: 0 }}
                className="text-slate-500 dark:text-slate-400"
              >
                Ask me anything about your spending — trends, savings tips, investment readiness, or drill into any category.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p
                  style={{ fontSize: '12px', fontWeight: '600', margin: 0, textTransform: 'uppercase', letterSpacing: '0.5px' }}
                  className="text-slate-400 dark:text-slate-500"
                >
                  Suggested
                </p>
                {suggestedPrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleChipClick(prompt)}
                    style={{
                      padding: '10px 14px',
                      borderRadius: '10px',
                      border: '1px solid',
                      cursor: 'pointer',
                      fontSize: '13px',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                      fontWeight: '400',
                      lineHeight: '1.4',
                      background: 'none',
                    }}
                    className="border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-slate-800 hover:border-blue-300 dark:hover:border-blue-600"
                  >
                    <span style={{ fontWeight: '500' }} className="text-blue-600 dark:text-blue-400">
                      {prompt.label}
                    </span>
                    <span className="text-slate-400 dark:text-slate-500"> — </span>
                    {prompt.question.length > 80
                      ? prompt.question.slice(0, 80) + '…'
                      : prompt.question}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Message bubbles */}
          {messages.map((msg) => (
            <div
              key={msg.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start',
                gap: '4px',
              }}
            >
              <div
                style={{
                  maxWidth: '85%',
                  padding: '10px 14px',
                  borderRadius: msg.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                  fontSize: '14px',
                  lineHeight: '1.5',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
                className={
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                }
                dangerouslySetInnerHTML={
                  msg.role === 'assistant'
                    ? { __html: formatMarkdown(msg.content) }
                    : undefined
                }
              >
                {msg.role === 'user' ? msg.content : undefined}
              </div>
            </div>
          ))}

          {/* Loading indicator */}
          {isLoading && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '4px' }}>
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: '14px 14px 14px 4px',
                  display: 'flex',
                  gap: '4px',
                  alignItems: 'center',
                }}
                className="bg-slate-100 dark:bg-slate-800"
              >
                <span className="chat-dot" style={{ animationDelay: '0ms' }} />
                <span className="chat-dot" style={{ animationDelay: '150ms' }} />
                <span className="chat-dot" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <form
          onSubmit={handleSubmit}
          style={{
            padding: '12px 16px',
            borderTop: '1px solid',
            display: 'flex',
            gap: '8px',
            flexShrink: 0,
          }}
          className="border-slate-200 dark:border-slate-700"
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your spending..."
            disabled={isLoading}
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: '10px',
              border: '1px solid',
              fontSize: '14px',
              outline: 'none',
              transition: 'border-color 0.15s ease',
              background: 'transparent',
            }}
            className="border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:border-blue-400 dark:focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            style={{
              padding: '10px 16px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: isLoading || !input.trim() ? '#94a3b8' : '#2563eb',
              color: 'white',
              fontWeight: '500',
              cursor: isLoading || !input.trim() ? 'not-allowed' : 'pointer',
              fontSize: '14px',
              transition: 'all 0.15s ease',
              flexShrink: 0,
            }}
          >
            Send
          </button>
        </form>
      </div>

      {/* Dot animation CSS */}
      <style jsx global>{`
        .chat-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background-color: #94a3b8;
          animation: chatBounce 1s ease-in-out infinite;
        }
        @keyframes chatBounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-6px); }
        }
      `}</style>
    </>
  );
};

/** Lightweight markdown → HTML for AI responses (bold, bullets, line breaks) */
function formatMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/^\- (.+)$/gm, '• $1')
    .replace(/^\d+\. (.+)$/gm, '<span style="margin-left:4px">$&</span>')
    .replace(/\n/g, '<br/>');
}

export default ChatDrawer;
