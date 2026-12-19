import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { WhyKudiPatakaSettings } from '../types';

interface WhyKudiPatakaViewProps {
  content: WhyKudiPatakaSettings;
  onExploreCollections: () => void;
}

export const WhyKudiPatakaView: React.FC<WhyKudiPatakaViewProps> = ({
  content,
  onExploreCollections,
}) => {
  return (
    <section className="w-full py-14 md:py-20 bg-[#FFFBF7]">
      <div className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="space-y-4">
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#FF005F]">
            Our Philosophy
          </p>
          <h1 className="text-3xl sm:text-5xl font-semibold text-[#1C1917] tracking-tight text-balance">
            {content.heading}
          </h1>
          <p className="text-base sm:text-lg text-[#57534E] leading-relaxed max-w-[60ch]">
            {content.subtitle}
          </p>
        </div>

        <div className="space-y-5 text-base text-[#44403C] leading-relaxed max-w-[68ch]">
          {content.paragraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          {content.highlights.map((item, idx) => (
            <div
              key={idx}
              className="p-6 rounded-2xl bg-white border border-[#EDE3D8] space-y-2"
            >
              <p className="text-xs font-semibold text-[#1E4D3B] tabular-nums">
                0{idx + 1}.
              </p>
              <h2 className="text-lg font-semibold text-[#1C1917]">{item.title}</h2>
              <p className="text-sm text-[#57534E] leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>

        <div>
          <button
            type="button"
            onClick={onExploreCollections}
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-md bg-[#FF005F] text-white text-sm font-semibold hover:bg-[#D90051] transition-colors cursor-pointer"
          >
            <span>Explore Collections</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
};
