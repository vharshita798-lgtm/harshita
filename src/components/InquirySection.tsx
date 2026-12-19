import React, { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import type { Category, InquiryFormSettings, Product } from '../types';

interface InquirySectionProps {
  formConfig: InquiryFormSettings;
  categories: Category[];
  products: Product[];
}

export const InquirySection: React.FC<InquirySectionProps> = ({
  formConfig,
  categories,
  products,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [productInterest, setProductInterest] = useState(
    categories[0]?.name || 'Convertible Kurtis'
  );
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [deliveryMeta, setDeliveryMeta] = useState<{
    emailSent: boolean;
    whatsappNotifyUrl: string | null;
    mailtoUrl: string | null;
  } | null>(null);

  const interestOptions = [
    ...categories.map((c) => c.name),
    ...products.map((p) => p.name),
    'Custom Sizing / Bulk Order',
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setConfirmation('');
    setDeliveryMeta(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          phone,
          productInterest,
          message,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        emailSent?: boolean;
        whatsappNotifyUrl?: string | null;
        mailtoUrl?: string | null;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit inquiry. Please check your details.');
      }
      setConfirmation(data.message || formConfig.confirmationMessage);
      setDeliveryMeta({
        emailSent: Boolean(data.emailSent),
        whatsappNotifyUrl: data.whatsappNotifyUrl || null,
        mailtoUrl: data.mailtoUrl || null,
      });
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not send your inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="contact-us"
      className="w-full py-16 md:py-24 bg-[#FAF2EA] border-t border-b border-[#EDE3D8]"
      aria-labelledby="customer-inquiry-heading"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#1E4D3B] mb-3">
              Customer Concierge
            </p>
            <h2
              id="customer-inquiry-heading"
              className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#1C1917] tracking-tight text-balance"
            >
              {formConfig.heading}
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#57534E] leading-relaxed">
              {formConfig.subheading}
            </p>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#EDE3D8] rounded-2xl p-6 sm:p-8 shadow-sm">
            {confirmation ? (
              <div className="py-8 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-[#1E4D3B]/10 text-[#1E4D3B] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-semibold text-[#1C1917]">Inquiry Received</h3>
                <p className="text-sm sm:text-base text-[#44403C] max-w-[44ch] mx-auto leading-relaxed">
                  {confirmation}
                </p>
                {deliveryMeta?.emailSent && (
                  <p className="text-xs text-[#1E4D3B] font-medium">
                    A copy has also been emailed directly to the Kudi Pataka team.
                  </p>
                )}
                {(deliveryMeta?.whatsappNotifyUrl || (deliveryMeta?.mailtoUrl && !deliveryMeta.emailSent)) && (
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    {deliveryMeta.whatsappNotifyUrl && (
                      <a
                        href={deliveryMeta.whatsappNotifyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-5 py-2.5 text-sm font-medium bg-[#25D366] text-white rounded-md hover:bg-[#1EBE5D] transition-colors"
                      >
                        Send on WhatsApp
                      </a>
                    )}
                    {deliveryMeta.mailtoUrl && !deliveryMeta.emailSent && (
                      <a
                        href={deliveryMeta.mailtoUrl}
                        className="px-5 py-2.5 text-sm font-medium bg-[#1E4D3B] text-white rounded-md hover:bg-[#163A2C] transition-colors"
                      >
                        Send via Email
                      </a>
                    )}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setConfirmation('');
                    setDeliveryMeta(null);
                  }}
                  className="mt-2 px-5 py-2.5 text-sm font-medium text-[#FF005F] border border-[#FF005F] rounded-md hover:bg-[#FF005F] hover:text-white transition-colors cursor-pointer"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                {error && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-lg bg-[#FFF1F3] border border-[#FF005F]/30 text-sm text-[#B80045]"
                  >
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="inquiry-name"
                      className="block text-xs font-medium text-[#1C1917] mb-1.5"
                    >
                      {formConfig.nameLabel}
                    </label>
                    <input
                      id="inquiry-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aanya Sharma"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md text-[#1C1917] focus:outline-none focus:border-[#FF005F]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="inquiry-email"
                      className="block text-xs font-medium text-[#1C1917] mb-1.5"
                    >
                      {formConfig.emailLabel}
                    </label>
                    <input
                      id="inquiry-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="aanya@example.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md text-[#1C1917] focus:outline-none focus:border-[#FF005F]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="inquiry-phone"
                      className="block text-xs font-medium text-[#1C1917] mb-1.5"
                    >
                      {formConfig.phoneLabel}
                    </label>
                    <input
                      id="inquiry-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md text-[#1C1917] focus:outline-none focus:border-[#FF005F]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="inquiry-interest"
                      className="block text-xs font-medium text-[#1C1917] mb-1.5"
                    >
                      {formConfig.interestLabel}
                    </label>
                    <select
                      id="inquiry-interest"
                      value={productInterest}
                      onChange={(e) => setProductInterest(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md text-[#1C1917] focus:outline-none focus:border-[#FF005F]"
                    >
                      {Array.from(new Set(interestOptions)).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="inquiry-message"
                    className="block text-xs font-medium text-[#1C1917] mb-1.5"
                  >
                    {formConfig.messageLabel}
                  </label>
                  <textarea
                    id="inquiry-message"
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share your preferred size, colour, or event date..."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md text-[#1C1917] focus:outline-none focus:border-[#FF005F] resize-y"
                  />
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-[#FF005F] text-white text-sm font-semibold hover:bg-[#D90051] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{submitting ? 'Sending...' : formConfig.submitButtonText}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
