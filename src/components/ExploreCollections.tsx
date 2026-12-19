import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { Category, CollectionsSectionSettings } from '../types';
import { ImageFrame } from './ImageFrame';

interface ExploreCollectionsProps {
  section: CollectionsSectionSettings;
  categories: Category[];
  onSelectCategory: (slug: string) => void;
  onOpenAdminCategories?: () => void;
}

export const ExploreCollections: React.FC<ExploreCollectionsProps> = ({
  section,
  categories,
  onSelectCategory,
  onOpenAdminCategories,
}) => {
  return (
    <section
      className="w-full py-16 md:py-24 bg-[#FFFBF7]"
      aria-labelledby="explore-collections-heading"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 md:mb-12">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#FF005F] mb-2">
              Curated Moods
            </p>
            <h2
              id="explore-collections-heading"
              className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#1C1917] tracking-tight text-balance"
            >
              {section.heading}
            </h2>
          </div>
          <p className="text-sm sm:text-base text-[#57534E] max-w-[48ch] leading-relaxed">
            {section.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.slug)}
              className="group text-left bg-white border border-[#EDE3D8] rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-[#FF005F] cursor-pointer flex flex-col"
            >
              <ImageFrame
                src={cat.imageUrl}
                alt={`${cat.name} outfit cutout`}
                placeholderLabel={`${cat.name} Outfit Cutout`}
                placeholderSublabel="Upload category cutout photograph in Admin."
                variant="cutout"
                fit="contain"
                className="w-full aspect-[4/3] bg-[#FAF2EA]/70 border-0 border-b border-[#EDE3D8]"
              />
              <div className="p-5 flex items-center justify-between gap-4 bg-white">
                <div className="min-w-0">
                  <h3 className="text-lg font-semibold text-[#1C1917] group-hover:text-[#FF005F] transition-colors truncate">
                    {cat.name}
                  </h3>
                  {cat.description && (
                    <p className="text-xs sm:text-sm text-[#57534E] mt-1 line-clamp-1">
                      {cat.description}
                    </p>
                  )}
                </div>
                <span className="w-9 h-9 rounded-full border border-[#E7DDD2] flex items-center justify-center text-[#1C1917] group-hover:bg-[#FF005F] group-hover:border-[#FF005F] group-hover:text-white transition-colors shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
            </button>
          ))}
        </div>

        {onOpenAdminCategories && categories.some((c) => !c.imageUrl) && (
          <div className="mt-8 text-right">
            <button
              type="button"
              onClick={onOpenAdminCategories}
              className="text-xs font-medium text-[#1E4D3B] hover:text-[#FF005F] underline underline-offset-4 cursor-pointer"
            >
              Upload category cutout photographs in Admin
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
