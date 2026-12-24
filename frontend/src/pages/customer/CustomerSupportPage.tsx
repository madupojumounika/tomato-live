import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, CheckCircle2, ChevronRight, CircleDot, MapPin } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  ErrorBanner,
  GlassCard,
  PrimaryButton,
  TomatoLogo,
  VisualAsset
} from '../../components/ui/Primitives';
import { apiFetch } from '../../lib/api';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  provider?: string;
  toolsUsed?: string[];
  orderCard?: {
    orderId: string;
    orderNumber: number;
    status: string;
    etaMinutes: number | null;
    evidence: string[];
  };
}

export const CustomerSupportPage: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Hi! Ask me anything about your order status, rider ETA, or delivery progress. I inspect real backend order & GPS data before replying.'
    }
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const askQuestion = async (question: string) => {
    if (!question.trim()) return;
    setError(null);
    setMessages((prev) => [...prev, { role: 'user', text: question }]);
    setInput('');
    setSending(true);

    try {
      const res = await apiFetch<{
        answer: string;
        provider: string;
        toolsUsed: string[];
        data?: {
          order?: {
            orderId: string;
            orderNumber: number;
            status: string;
            etaMinutes: number | null;
            evidence?: string[];
          };
        };
      }>('/api/support/ask', {
        method: 'POST',
        body: JSON.stringify({ question })
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.answer,
          provider: res.provider,
          toolsUsed: res.toolsUsed,
          orderCard: res.data?.order?.orderId
            ? {
                orderId: res.data.order.orderId,
                orderNumber: res.data.order.orderNumber,
                status: res.data.order.status,
                etaMinutes: res.data.order.etaMinutes,
                evidence: res.data.order.evidence ?? []
              }
            : undefined
        }
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Support request failed');
    } finally {
      setSending(false);
    }
  };

  return (
    <AppShell
      title="Tomato AI Assistant"
      subtitle="Connected to live order, rider GPS, and delay-risk telemetry"
    >
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            'Where is my order #10423?',
            'Is my active order delayed?',
            'What is the ETA for order #10422?'
          ].map((prompt) => (
            <button
              key={prompt}
              onClick={() => void askQuestion(prompt)}
              className="rounded-xl border border-white/10 bg-[#0B0F1D] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-[#E54836]/50 hover:text-white transition"
            >
              {prompt}
            </button>
          ))}
        </div>

        {error && <ErrorBanner message={error} />}

        <GlassCard className="flex h-[540px] flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/10 bg-[#0B0F1D] px-5 py-3.5">
            <div className="flex items-center gap-3">
              <TomatoLogo compact />
              <span className="text-base font-bold text-white">Tomato AI Assistant</span>
              <span className="rounded-md bg-purple-500/20 border border-purple-500/30 px-2 py-0.5 text-[11px] font-bold text-purple-300">
                Beta
              </span>
            </div>
            <span className="text-[11px] font-semibold text-emerald-400">Live Backend Tools</span>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto bg-[#070913]/80 p-5">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex items-end gap-3.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'assistant' && (
                  <div className="hidden h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-cyan-500/30 bg-[#090E1C] p-1 shadow-[0_0_18px_rgba(23,175,192,0.2)] sm:flex items-center justify-center">
                    <VisualAsset
                      src="/images/ai-robot.jpg"
                      alt="Tomato AI Assistant"
                      className="h-full w-full rounded-xl object-cover"
                      fallback={<Bot className="h-9 w-9 text-[#17AFC0]" />}
                    />
                  </div>
                )}

                <div
                  className={`max-w-xl rounded-2xl px-4 py-3.5 text-sm shadow-sm ${
                    m.role === 'user'
                      ? 'bg-gradient-to-r from-[#E54836] to-[#DC2626] text-white'
                      : 'border border-white/10 bg-[#111629] text-slate-100'
                  }`}
                >
                  <p className="whitespace-pre-line leading-relaxed">{m.text}</p>

                  {m.orderCard && (
                    <div className="mt-3.5 space-y-2 border-t border-white/10 pt-3 text-xs">
                      <p className="flex items-center gap-1.5 font-semibold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Status: {m.orderCard.status.replace(/_/g, ' ')}
                      </p>
                      {m.orderCard.evidence[0] && (
                        <p className="flex items-center gap-1.5 text-slate-300">
                          <CircleDot className="h-3.5 w-3.5 text-purple-400" />
                          Delay Reason: {m.orderCard.evidence[0]}
                        </p>
                      )}
                      <Link
                        to={`/customer/track/${m.orderCard.orderId}`}
                        className="inline-flex items-center gap-1 pt-1 font-semibold text-[#17AFC0] hover:underline"
                      >
                        <MapPin className="h-3.5 w-3.5" /> View Live Map →
                      </Link>
                    </div>
                  )}

                  {m.toolsUsed && m.toolsUsed.length > 0 && (
                    <p className="mt-2 text-[10px] text-slate-400">
                      Tools: {m.toolsUsed.join(', ')} ({m.provider})
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askQuestion(input);
            }}
            className="flex items-center gap-3 border-t border-white/10 bg-[#0B0F1D] p-3.5"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about your order..."
              className="flex-1 bg-transparent px-2 text-sm text-white outline-none placeholder:text-slate-500"
            />
            <PrimaryButton type="submit" loading={sending} className="h-10 w-10 rounded-xl p-0">
              <ChevronRight className="h-5 w-5" />
            </PrimaryButton>
          </form>
        </GlassCard>
      </div>
    </AppShell>
  );
};
