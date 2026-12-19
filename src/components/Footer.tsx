import React, { useState } from 'react';
import { Instagram, Mail, Phone, X } from 'lucide-react';
import type { Category, FooterSettings } from '../types';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  logoUrl: string;
  logoAlt: string;
  footer: FooterSettings;
  categories: Category[];
  onSelectCategory: (slug: string) => void;
  onNavigateWhy: () => void;
  onNavigateContact: () => void;
  onNavigateAdmin: () => void;
}

type PolicyType = 'shipping' | 'return' | 'privacy' | null;

export const Footer: React.FC<FooterProps> = ({
  logoUrl,
  logoAlt,
  footer,
  categories,
  onSelectCategory,
  onNavigateWhy,
  onNavigateContact,
  onNavigateAdmin,
}) => {
  const [activePolicy, setActivePolicy] = useState<PolicyType>(null);

  const policyTitle =
    activePolicy === 'shipping'
      ? 'Shipping Policy'
      : activePolicy === 'return'
        ? 'Return & Exchange Policy'
        : 'Privacy Policy';

  const policyBody =
    activePolicy === 'shipping'
      ? footer.shippingPolicy
      : activePolicy === 'return'
        ? footer.returnPolicy
        : footer.privacyPolicy;

  return (
    <footer className="w-full bg-[#FAF2EA] border-t border-[#E6DACB] text-[#1C1917]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Column 1: Brand Identity */}
          <div className="lg:col-span-4 space-y-4">
            <BrandLogo logoUrl={logoUrl} logoAlt={logoAlt} size="footer" />
            <p className="text-sm text-[#57534E] leading-relaxed max-w-[36ch]">
              {footer.brandDescription}
            </p>
            <a
              href={footer.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#1C1917] hover:text-[#FF005F] transition-colors pt-1"
            >
              <Instagram className="w-4 h-4 text-[#FF005F]" />
              <span>{footer.instagramHandle}</span>
            </a>
          </div>

          {/* Column 2: Shop Links */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E4D3B] mb-4">
              Shop
            </h3>
            <ul className="space-y-2.5 text-sm text-[#44403C]">
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('all')}
                  className="hover:text-[#FF005F] transition-colors cursor-pointer"
                >
                  All Collections
                </button>
              </li>
              {categories.map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat.slug)}
                    className="hover:text-[#FF005F] transition-colors cursor-pointer"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Policies & Info */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E4D3B] mb-4">
              Care & Policies
            </h3>
            <ul className="space-y-2.5 text-sm text-[#44403C]">
              <li>
                <button
                  type="button"
                  onClick={onNavigateWhy}
                  className="hover:text-[#FF005F] transition-colors cursor-pointer"
                >
                  Why Kudi Pataka
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onNavigateContact}
                  className="hover:text-[#FF005F] transition-colors cursor-pointer"
                >
                  Contact Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy('shipping')}
                  className="hover:text-[#FF005F] transition-colors cursor-pointer"
                >
                  Shipping Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy('return')}
                  className="hover:text-[#FF005F] transition-colors cursor-pointer"
                >
                  Return Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy('privacy')}
                  className="hover:text-[#FF005F] transition-colors cursor-pointer"
                >
                  Privacy Policy
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Customer Support */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E4D3B] mb-4">
              Customer Support
            </h3>
            <a
              href={`mailto:${footer.supportEmail}`}
              className="flex items-center gap-2.5 text-sm text-[#44403C] hover:text-[#FF005F] transition-colors"
            >
              <Mail className="w-4 h-4 text-[#1E4D3B] shrink-0" />
              <span>{footer.supportEmail}</span>
            </a>
            <a
              href={`tel:${footer.supportPhone.replace(/\s+/g, '')}`}
              className="flex items-center gap-2.5 text-sm text-[#44403C] hover:text-[#FF005F] transition-colors"
            >
              <Phone className="w-4 h-4 text-[#1E4D3B] shrink-0" />
              <span className="tabular-nums">{footer.supportPhone}</span>
            </a>
            <p className="text-xs text-[#57534E] pt-1 leading-relaxed">{footer.supportHours}</p>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#E6DACB] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#57534E]">
          <p>{footer.copyrightText}</p>
          <button
            type="button"
            onClick={onNavigateAdmin}
            className="hover:text-[#FF005F] transition-colors cursor-pointer"
          >
            Store Admin Dashboard
          </button>
        </div>
      </div>

      {/* Policy Dialog */}
      {activePolicy && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-modal-title"
        >
          <div className="bg-[#FFFBF7] border border-[#EDE3D8] rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-xl">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 id="policy-modal-title" className="text-xl font-semibold text-[#1C1917]">
                {policyTitle}
              </h3>
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="p-2 rounded-md text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                aria-label="Close policy dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#44403C] leading-relaxed whitespace-pre-line">
              {policyBody}
            </p>
          </div>
        </div>
      )}
    </footer>
  );
};
