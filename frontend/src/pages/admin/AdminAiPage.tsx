import React, { useState } from 'react';
import { Bot, Send } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { ErrorBanner, GlassCard, PrimaryButton } from '../../components/ui/Primitives';
import { apiFetch } from '../../lib/api';

interface OpsMessage {
  role: 'user' | 'assistant';
  text: string;
  toolsUsed?: string[];
  provider?: string;
}

export const AdminAiPage: React.FC = () => {
  const [messages, setMessages] = useState<OpsMessage[]>([
    {
      role: 'assistant',
      text: 'Tomato Live AI Operations Copilot ready. Ask about any order delay, available nearby riders, or orders at risk of missing their ETA.'
    }
  ]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = async (prompt: string) => {
    if (!prompt.trim()) return;
    setError(null);
    setMessages((prev) => [...prev, { role: 'user', text: prompt }]);
    setQuestion('');
    setLoading(true);
    try {
      const res = await apiFetch<{
        answer: string;
        toolsUsed: string[];
        provider: string;
      }>('/api/support/ask', {
        method: 'POST',
        body: JSON.stringify({ question: prompt })
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.answer,
          toolsUsed: res.toolsUsed,
          provider: res.provider
        }
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI query failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      title="AI Operations Assistant"
      subtitle="Tool-grounded operational intelligence across orders, riders, and SLA risk"
    >
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex flex-wrap gap-2">
          {[
            'Why is order #10423 delayed?',
            'Find available riders near Banjara Hills',
            'Show orders at risk of missing their ETA',
            'Give me an operations summary'
          ].map((preset) => (
            <button
              key={preset}
              onClick={() => void ask(preset)}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300 hover:bg-white/10"
            >
              {preset}
            </button>
          ))}
        </div>

        {error && <ErrorBanner message={error} />}

        <GlassCard className="flex h-[520px] flex-col overflow-hidden">
          <div className="flex items-center gap-2.5 border-b border-white/[0.07] px-5 py-3.5">
            <Bot className="h-5 w-5 text-purple-400" />
            <span className="text-sm font-bold text-white">Ops Intelligence Copilot</span>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-2xl rounded-2xl px-4 py-3 text-sm ${
                    m.role === 'user'
                      ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white'
                      : 'border border-white/[0.08] bg-[#161D33] text-slate-200'
                  }`}
                >
                  <p className="whitespace-pre-line">{m.text}</p>
                  {m.toolsUsed && (
                    <p className="mt-2 text-[11px] text-cyan-400">
                      Backend tools: {m.toolsUsed.join(', ')} • Provider: {m.provider}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(question);
            }}
            className="flex items-center gap-3 border-t border-white/[0.07] bg-[#0B0F1D] p-3.5"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask operations question (e.g. Show orders at risk of missing their ETA)..."
              className="flex-1 bg-transparent px-2 text-sm text-white outline-none"
            />
            <PrimaryButton type="submit" loading={loading}>
              <Send className="h-4 w-4" />
            </PrimaryButton>
          </form>
        </GlassCard>
      </div>
    </AppShell>
  );
};
