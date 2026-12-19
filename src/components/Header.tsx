import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ShoppingBag } from 'lucide-react';
import type { Category } from '../types';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  logoUrl: string;
  logoAlt: string;
  categories: Category[];
  bagCount: number;
  activeView: 'home' | 'collection' | 'why' | 'admin';
  onNavigateHome: () => void;
  onSelectCategory: (slug: string) => void;
  onNavigateWhy: () => void;
  onNavigateContact: () => void;
  onOpenBag: () => void;
  onNavigateAdmin: () => void;
  onOpenSizeChart: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  logoUrl,
  logoAlt,
  categories,
  bagCount,
  activeView,
  onNavigateHome,
  onSelectCategory,
  onNavigateWhy,
  onNavigateContact,
  onOpenBag,
  onNavigateAdmin,
  onOpenSizeChart,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const mobileDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideDesktop = dropdownRef.current?.contains(target);
      const insideMobile = mobileDropdownRef.current?.contains(target);
      if (!insideDesktop && !insideMobile) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCategoryPick = (slug: string) => {
    setDropdownOpen(false);
    onSelectCategory(slug);
  };

  const renderDropdownMenu = () => (
    <div className="absolute left-0 top-full pt-2 w-60 z-50">
      <div className="bg-white border border-[#EDE3D8] rounded-xl shadow-lg py-2">
        <button
          type="button"
          onClick={() => handleCategoryPick('all')}
          className="w-full text-left px-4 py-2.5 text-sm font-medium text-[#1C1917] hover:bg-[#FFE8DF]/50 hover:text-[#FF005F] transition-colors cursor-pointer"
        >
          All Collections
        </button>
        <div className="my-1 border-t border-[#F3EAE0]" />
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => handleCategoryPick(cat.slug)}
            className="w-full text-left px-4 py-2 text-sm text-[#44403C] hover:bg-[#FFE8DF]/50 hover:text-[#FF005F] transition-colors cursor-pointer"
          >
            {cat.name}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FFFBF7]/95 backdrop-blur-md border-b border-[#EDE3D8]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-20 md:h-[88px] flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Brand Logo (large & clear in upper-left, original aspect ratio) */}
        <div className="flex items-center shrink-0">
          <BrandLogo
            logoUrl={logoUrl}
            logoAlt={logoAlt}
            size="header"
            onClick={onNavigateHome}
          />
        </div>

        {/* Zone 2: Main Navigation (4 items, visible on tablet and desktop without hamburger) */}
        <nav
          className="hidden md:flex items-center gap-5 lg:gap-8 text-sm font-medium text-[#1C1917]"
          aria-label="Primary Navigation"
        >
          <button
            type="button"
            onClick={onNavigateHome}
            className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
              activeView === 'home'
                ? 'border-[#FF005F] text-[#FF005F]'
                : 'border-transparent hover:text-[#FF005F]'
            }`}
          >
            Home
          </button>

          <div
            className="relative"
            ref={dropdownRef}
            onMouseEnter={() => setDropdownOpen(true)}
            onMouseLeave={() => setDropdownOpen(false)}
          >
            <button
              type="button"
              onClick={() => setDropdownOpen((v) => !v)}
              aria-expanded={dropdownOpen}
              aria-haspopup="true"
              className={`inline-flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                activeView === 'collection'
                  ? 'border-[#FF005F] text-[#FF005F]'
                  : 'border-transparent hover:text-[#FF005F]'
              }`}
            >
              <span>Shop the Mood</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  dropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {dropdownOpen && renderDropdownMenu()}
          </div>

          <button
            type="button"
            onClick={onNavigateWhy}
            className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
              activeView === 'why'
                ? 'border-[#FF005F] text-[#FF005F]'
                : 'border-transparent hover:text-[#FF005F]'
            }`}
          >
            Why Kudi Pataka
          </button>

          <button
            type="button"
            onClick={onOpenSizeChart}
            className="py-1 whitespace-nowrap shrink-0 border-b-2 border-transparent hover:text-[#FF005F] transition-colors cursor-pointer"
          >
            Size Chart
          </button>

          <button
            type="button"
            onClick={onNavigateContact}
            className="py-1 whitespace-nowrap shrink-0 border-b-2 border-transparent hover:text-[#FF005F] transition-colors cursor-pointer"
          >
            Contact Us
          </button>
        </nav>

        {/* Zone 3: Bag Action & Admin Link */}
        <div className="flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={onNavigateAdmin}
            className={`text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 px-2.5 py-2 rounded-md transition-colors cursor-pointer ${
              activeView === 'admin'
                ? 'text-[#FF005F] bg-[#FFE8DF]/60'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Admin
          </button>
          <button
            type="button"
            onClick={onOpenBag}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#1E4D3B] text-white text-xs sm:text-sm font-medium hover:bg-[#163A2C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={`Open shopping bag with ${bagCount} items`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Bag</span>
            <span className="tabular-nums">({bagCount})</span>
          </button>
        </div>
      </div>

      {/* Mobile Inline Navigation Bar (replaces hamburger menu) */}
      <nav
        className="md:hidden border-t border-[#F3EAE0] px-4 py-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-medium text-[#1C1917]"
        aria-label="Mobile Navigation"
      >
        <button
          type="button"
          onClick={onNavigateHome}
          className={`py-1 whitespace-nowrap shrink-0 cursor-pointer ${
            activeView === 'home' ? 'text-[#FF005F]' : 'hover:text-[#FF005F]'
          }`}
        >
          Home
        </button>

        <div className="relative shrink-0" ref={mobileDropdownRef}>
          <button
            type="button"
            onClick={() => setDropdownOpen((v) => !v)}
            aria-expanded={dropdownOpen}
            aria-haspopup="true"
            className={`inline-flex items-center gap-1 py-1 whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'collection' ? 'text-[#FF005F]' : 'hover:text-[#FF005F]'
            }`}
          >
            <span>Shop the Mood</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                dropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          {dropdownOpen && renderDropdownMenu()}
        </div>

        <button
          type="button"
          onClick={onNavigateWhy}
          className={`py-1 whitespace-nowrap shrink-0 cursor-pointer ${
            activeView === 'why' ? 'text-[#FF005F]' : 'hover:text-[#FF005F]'
          }`}
        >
          Why Kudi Pataka
        </button>

        <button
          type="button"
          onClick={onOpenSizeChart}
          className="py-1 whitespace-nowrap shrink-0 hover:text-[#FF005F] cursor-pointer"
        >
          Size Chart
        </button>

        <button
          type="button"
          onClick={onNavigateContact}
          className="py-1 whitespace-nowrap shrink-0 hover:text-[#FF005F] cursor-pointer"
        >
          Contact Us
        </button>
      </nav>
    </header>
  );
};

