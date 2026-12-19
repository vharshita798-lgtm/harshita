import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Loader2, Send, X } from 'lucide-react';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface WhatsAppAiWidgetProps {
  ownerWhatsappNumber: string;
  onNavigateContact: () => void;
}

const STARTER_PROMPTS = [
  'Convertible Kurti details',
  'Kurtis under ₹1,500',
  'Shipping & returns',
];

function buildClientWhatsAppUrl(rawPhone: string, text: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.79 14.12c-.24.68-1.42 1.3-1.95 1.38-.5.07-1.12.1-1.8-.12-.42-.13-.96-.31-1.64-.6-2.88-1.24-4.76-4.14-4.9-4.33-.14-.19-1.17-1.56-1.17-2.97s.74-2.1 1-2.39c.26-.29.57-.36.76-.36.19 0 .38 0 .55.01.18.01.41-.07.64.49.24.57.81 1.98.88 2.12.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.37-.43.5-.14.14-.29.3-.12.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.12.19-.29.38-.24.64-.14.26.1 1.67.79 1.95.93.29.14.48.21.55.33.07.12.07.69-.17 1.37z" />
  </svg>
);

export const WhatsAppAiWidget: React.FC<WhatsAppAiWidgetProps> = ({
  ownerWhatsappNumber,
  onNavigateContact,
}) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Hi! Welcome to Kudi Pataka. Ask me about our Convertible Kurti, sizing, colours, prices, or shipping and returns.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, sending]);

  const sendMessage = async (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || sending) return;

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setError('');
    setSending(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Could not reach the Kudi Pataka assistant.');
      }
      setMessages((prev) => [...prev, { role: 'assistant', text: data.reply as string }]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  const lastUserMessage =
    [...messages].reverse().find((m) => m.role === 'user')?.text ||
    'Hi Kudi Pataka! I would love help with an outfit.';
  const whatsappHandoffUrl = ownerWhatsappNumber
    ? buildClientWhatsAppUrl(ownerWhatsappNumber, `Hi Kudi Pataka! ${lastUserMessage}`)
    : null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div
          className="w-[calc(100vw-2.5rem)] sm:w-[370px] max-h-[75vh] bg-[#FFFBF7] border border-[#E2D6C8] rounded-2xl shadow-2xl overflow-hidden flex flex-col"
          role="dialog"
          aria-label="Kudi Pataka AI Assistant"
        >
          {/* Chat Header */}
          <div className="bg-[#1E4D3B] text-white px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-full bg-[#25D366] text-white flex items-center justify-center shrink-0">
                <WhatsAppIcon className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-tight truncate">Kudi Pataka Stylist</p>
                <p className="text-[11px] text-white/80 leading-tight mt-0.5 truncate">
                  AI Assistant · Live Catalog Help
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-md text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Close chat assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF2EA]">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-[13px] leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#FF005F] text-white rounded-br-sm'
                      : 'bg-white text-[#1C1917] border border-[#EDE3D8] rounded-bl-sm'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {messages.length === 1 && !sending && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E2D6C8] text-[#1E4D3B] rounded-full hover:border-[#FF005F] hover:text-[#FF005F] transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-white border border-[#EDE3D8] text-xs text-[#57534E] inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1E4D3B]" />
                  <span>Typing...</span>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-2.5 rounded-lg bg-[#FFF1F3] border border-[#FF005F]/30 text-xs text-[#B80045]"
              >
                {error}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Handoff Strip */}
          <div className="px-4 py-2 bg-[#FFFBF7] border-t border-[#EDE3D8] flex items-center justify-between gap-2 text-[11px]">
            {whatsappHandoffUrl ? (
              <a
                href={whatsappHandoffUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-[#1E4D3B] hover:text-[#128C7E] transition-colors"
              >
                <WhatsAppIcon className="w-3.5 h-3.5 text-[#25D366]" />
                <span>Chat directly on WhatsApp</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onNavigateContact();
                }}
                className="font-medium text-[#1E4D3B] hover:text-[#FF005F] transition-colors cursor-pointer"
              >
                Need human help? Send an inquiry
              </button>
            )}
          </div>

          {/* Composer */}
          <div className="p-3 bg-white border-t border-[#EDE3D8] flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about sizes, styles, shipping..."
              disabled={sending}
              maxLength={1000}
              className="flex-1 px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md text-[#1C1917] focus:outline-none focus:border-[#FF005F]"
              aria-label="Message Kudi Pataka AI assistant"
            />
            <button
              type="button"
              onClick={() => void sendMessage()}
              disabled={sending || !input.trim()}
              className="p-2.5 rounded-md bg-[#1E4D3B] text-white hover:bg-[#163A2C] disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Floating Lower-Right WhatsApp Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close WhatsApp AI assistant' : 'Open WhatsApp AI assistant'}
        aria-expanded={open}
        className="w-14 h-14 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-white shadow-lg flex items-center justify-center transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D3B] cursor-pointer"
      >
        {open ? <X className="w-6 h-6" /> : <WhatsAppIcon className="w-7 h-7" />}
      </button>
    </div>
  );
};
