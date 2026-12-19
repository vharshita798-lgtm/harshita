import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { BombBannerSettings } from '../types';
import { ImageFrame } from './ImageFrame';

interface BombProductBannerProps {
  banner: BombBannerSettings;
  onShopNow: (categorySlug: string) => void;
  onOpenAdminBanner?: () => void;
}

export const BombProductBanner: React.FC<BombProductBannerProps> = ({
  banner,
  onShopNow,
  onOpenAdminBanner,
}) => {
  return (
    <section
      className="w-full bg-gradient-to-br from-[#FFFBF7] via-[#FAF2EA] to-[#FFE8DF]/70 border-b border-[#EDE3D8]"
      aria-label="Featured Convertible Kurti"
    >
      {/* Full-width edge-to-edge Convertible Kurti Banner with zero gap below header */}
      <div className="w-full">
        <ImageFrame
          src={banner.imageUrl}
          alt={banner.heading || 'Kudi Pataka Convertible Kurti'}
          placeholderLabel="Convertible Kurti Photograph"
          placeholderSublabel="Upload your original Convertible Kurti banner photo in the Admin Dashboard."
          actionLabel={onOpenAdminBanner ? 'Upload Banner Photo' : undefined}
          onPlaceholderAction={onOpenAdminBanner}
          variant="banner"
          fit="cover"
          className="w-full h-[60vh] sm:h-[70vh] lg:h-[calc(100vh-124px)] min-h-[380px] max-h-[820px] rounded-none border-0! bg-[#FAF2EA]"
        />
      </div>

      {/* Product Heading, Description & Shop Now CTA After Banner */}
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
        <div className="max-w-3xl mx-auto text-center flex flex-col items-center">
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#1E4D3B] mb-3">
            Signature Silhouette
          </p>
          <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-semibold text-[#1C1917] leading-[1.12] tracking-tight text-balance">
            {banner.heading}
          </h1>
          <p className="mt-4 text-base sm:text-[17px] text-[#44403C] leading-relaxed max-w-[56ch]">
            {banner.description}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onShopNow(banner.ctaCategorySlug || 'convertible-kurtis')}
              className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-md bg-[#FF005F] text-white text-sm font-semibold hover:bg-[#D90051] transition-colors shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{banner.ctaText || 'Shop Now'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
