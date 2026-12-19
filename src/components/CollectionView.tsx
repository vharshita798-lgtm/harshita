import React, { useMemo, useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { Category, ColourOption, NecklineOption, Product } from '../types';
import { ImageFrame } from './ImageFrame';

interface CollectionViewProps {
  categories: Category[];
  products: Product[];
  colours: ColourOption[];
  necklines: NecklineOption[];
  selectedCategorySlug: string;
  onSelectCategorySlug: (slug: string) => void;
  onSelectProduct: (product: Product) => void;
  onTryOnProduct: (productId: string) => void;
}

export const CollectionView: React.FC<CollectionViewProps> = ({
  categories,
  products,
  colours,
  necklines,
  selectedCategorySlug,
  onSelectCategorySlug,
  onSelectProduct,
  onTryOnProduct,
}) => {
  const [availability, setAvailability] = useState<'all' | 'inStock' | 'outOfStock'>('all');
  const [maxPrice, setMaxPrice] = useState<number>(2000);
  const [minPrice, setMinPrice] = useState<number>(0);
  const [selectedColourIds, setSelectedColourIds] = useState<string[]>([]);
  const [selectedNecklineIds, setSelectedNecklineIds] = useState<string[]>([]);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeCategory = categories.find((c) => c.slug === selectedCategorySlug) || null;

  const toggleColour = (id: string) => {
    setSelectedColourIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleNeckline = (id: string) => {
    setSelectedNecklineIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const resetFilters = () => {
    setAvailability('all');
    setMinPrice(0);
    setMaxPrice(2000);
    setSelectedColourIds([]);
    setSelectedNecklineIds([]);
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (activeCategory && p.categoryId !== activeCategory.id) return false;
      if (availability === 'inStock' && !p.inStock) return false;
      if (availability === 'outOfStock' && p.inStock) return false;
      if (p.price < minPrice || p.price > maxPrice) return false;
      if (selectedColourIds.length > 0 && !selectedColourIds.includes(p.colourId)) return false;
      if (selectedNecklineIds.length > 0 && !selectedNecklineIds.includes(p.necklineId)) return false;
      return true;
    });
  }, [
    products,
    activeCategory,
    availability,
    minPrice,
    maxPrice,
    selectedColourIds,
    selectedNecklineIds,
  ]);

  const filterPanel = (
    <div className="bg-white border border-[#EDE3D8] rounded-2xl p-5 space-y-6">
      <div className="flex items-center justify-between border-b border-[#F2E9DF] pb-3">
        <h2 className="text-sm font-semibold text-[#1C1917]">Filter Collection</h2>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#FF005F] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* Availability */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1E4D3B] mb-2.5">
          Availability
        </h3>
        <div className="space-y-2 text-sm text-[#44403C]">
          {[
            { value: 'all', label: 'All Pieces' },
            { value: 'inStock', label: 'In Stock Only' },
            { value: 'outOfStock', label: 'Sold Out' },
          ].map((opt) => (
            <label key={opt.value} className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="radio"
                name="availability"
                checked={availability === opt.value}
                onChange={() => setAvailability(opt.value as 'all' | 'inStock' | 'outOfStock')}
                className="accent-[#FF005F]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Price Range ₹0–₹2,000 */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1E4D3B]">
            Price Range
          </h3>
          <span className="text-xs font-medium text-[#1C1917] tabular-nums">
            ₹{minPrice.toLocaleString('en-IN')} – ₹{maxPrice.toLocaleString('en-IN')}
          </span>
        </div>
        <div className="space-y-3">
          <div>
            <label htmlFor="min-price-range" className="block text-[11px] text-[#57534E]">
              Minimum (₹0 – ₹{maxPrice})
            </label>
            <input
              id="min-price-range"
              type="range"
              min={0}
              max={2000}
              step={50}
              value={minPrice}
              onChange={(e) => {
                const v = Number(e.target.value);
                setMinPrice(Math.min(v, maxPrice));
              }}
              className="w-full accent-[#FF005F] mt-1"
            />
          </div>
          <div>
            <label htmlFor="max-price-range" className="block text-[11px] text-[#57534E]">
              Maximum (₹{minPrice} – ₹2,000)
            </label>
            <input
              id="max-price-range"
              type="range"
              min={0}
              max={2000}
              step={50}
              value={maxPrice}
              onChange={(e) => {
                const v = Number(e.target.value);
                setMaxPrice(Math.max(v, minPrice));
              }}
              className="w-full accent-[#FF005F] mt-1"
            />
          </div>
        </div>
      </div>

      {/* Dynamic Colours */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1E4D3B] mb-2.5">
          Colour
        </h3>
        <div className="space-y-2">
          {colours.map((col) => {
            const checked = selectedColourIds.includes(col.id);
            return (
              <label key={col.id} className="flex items-center gap-2.5 text-sm text-[#44403C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleColour(col.id)}
                  className="accent-[#FF005F]"
                />
                <span
                  className="w-3.5 h-3.5 rounded-full border border-[#D6C6B6] shrink-0"
                  style={{ backgroundColor: col.hex }}
                />
                <span>{col.name}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Dynamic Necklines */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1E4D3B] mb-2.5">
          Neckline
        </h3>
        <div className="space-y-2">
          {necklines.map((neck) => {
            const checked = selectedNecklineIds.includes(neck.id);
            return (
              <label key={neck.id} className="flex items-center gap-2.5 text-sm text-[#44403C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleNeckline(neck.id)}
                  className="accent-[#FF005F]"
                />
                <span>{neck.name}</span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <section className="w-full py-10 md:py-14 bg-[#FFFBF7] min-h-[70vh]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Collection Header & Category Switcher */}
        <div className="border-b border-[#EDE3D8] pb-6 mb-8">
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#FF005F] mb-2">
            Shop the Mood
          </p>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl sm:text-4xl font-semibold text-[#1C1917] tracking-tight">
                {activeCategory ? activeCategory.name : 'All Collections'}
              </h1>
              {activeCategory?.description && (
                <p className="text-sm text-[#57534E] mt-1.5">{activeCategory.description}</p>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[#57534E] tabular-nums">
              Showing {filteredProducts.length} of {products.length} pieces
            </p>
          </div>

          <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => onSelectCategorySlug('all')}
              className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategorySlug === 'all'
                  ? 'bg-[#FF005F] text-white'
                  : 'bg-white border border-[#EDE3D8] text-[#44403C] hover:border-[#FF005F]'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategorySlug(cat.slug)}
                className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategorySlug === cat.slug
                    ? 'bg-[#FF005F] text-white'
                    : 'bg-white border border-[#EDE3D8] text-[#44403C] hover:border-[#FF005F]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Filter Toggle */}
        <div className="lg:hidden mb-5">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-white border border-[#EDE3D8] rounded-md text-[#1C1917] cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#FF005F]" />
            <span>{mobileFiltersOpen ? 'Hide Filters' : 'Filter Products'}</span>
          </button>
          {mobileFiltersOpen && <div className="mt-4">{filterPanel}</div>}
        </div>

        {/* Desktop Layout: Sidebar Filters + 3-Col Product Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <aside className="hidden lg:block lg:col-span-3 sticky top-28">{filterPanel}</aside>

          <div className="lg:col-span-9">
            {filteredProducts.length === 0 ? (
              <div className="bg-white border border-[#EDE3D8] rounded-2xl p-10 text-center space-y-3">
                <p className="text-base font-semibold text-[#1C1917]">
                  No pieces match your selected filters
                </p>
                <p className="text-sm text-[#57534E]">
                  Try adjusting your price range, colour, or neckline selection.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-2 px-5 py-2.5 text-sm font-medium bg-[#FF005F] text-white rounded-md hover:bg-[#D90051] transition-colors cursor-pointer"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map((product) => {
                  const cat = categories.find((c) => c.id === product.categoryId);
                  const neck = necklines.find((n) => n.id === product.necklineId);
                  const col = colours.find((c) => c.id === product.colourId);

                  return (
                    <article
                      key={product.id}
                      className="bg-white border border-[#EDE3D8] rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md flex flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="text-left block w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF005F]"
                      >
                        <ImageFrame
                          src={product.imageUrl}
                          alt={product.name}
                          placeholderLabel={product.name}
                          placeholderSublabel="Garment photograph coming soon."
                          variant="product"
                          fit="cover"
                          className="w-full aspect-[3/4] border-0 border-b border-[#EDE3D8]"
                        />
                      </button>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-1.5 text-[11px] text-[#57534E] truncate">
                            <span>{cat?.name || 'Collection'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{neck?.name || 'Tailored'}</span>
                            {!product.inStock && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#B80045] font-medium">Sold Out</span>
                              </>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => onSelectProduct(product)}
                            className="mt-1 text-left text-base font-semibold text-[#1C1917] hover:text-[#FF005F] transition-colors line-clamp-1 cursor-pointer"
                          >
                            {product.name}
                          </button>

                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <span className="text-[15px] font-semibold text-[#1C1917] tabular-nums">
                              ₹{product.price.toLocaleString('en-IN')}
                            </span>
                            {col && (
                              <span className="inline-flex items-center gap-1.5 text-xs text-[#57534E]">
                                <span
                                  className="w-3 h-3 rounded-full border border-[#D6C6B6]"
                                  style={{ backgroundColor: col.hex }}
                                />
                                <span>{col.name}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[#F3EAE0] flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product)}
                            className="flex-1 py-2 px-3 text-xs font-medium text-[#1C1917] bg-[#FAF2EA] rounded-md hover:bg-[#FFE8DF] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            View Piece
                          </button>
                          <button
                            type="button"
                            onClick={() => onTryOnProduct(product.id)}
                            className="py-2 px-3 text-xs font-medium text-[#FF005F] border border-[#FF005F]/40 rounded-md hover:bg-[#FF005F] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Try On
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
