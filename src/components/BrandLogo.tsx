import React from 'react';

interface BrandLogoProps {
  logoUrl: string;
  logoAlt: string;
  size?: 'header' | 'footer';
  onClick?: () => void;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  logoUrl,
  logoAlt,
  size = 'header',
  onClick,
}) => {
  const heightClass = size === 'header' ? 'h-12 sm:h-14 md:h-16' : 'h-12 sm:h-14';
  const wordmarkClass =
    size === 'header'
      ? 'text-2xl sm:text-3xl tracking-tight leading-none'
      : 'text-2xl tracking-tight leading-none';

  const content = logoUrl ? (
    <img
      src={logoUrl}
      alt={logoAlt || 'Kudi Pataka'}
      referrerPolicy="no-referrer"
      className={`${heightClass} w-auto max-w-[220px] sm:max-w-[260px] object-contain block`}
    />
  ) : (
    <span className={`inline-flex items-baseline gap-1.5 whitespace-nowrap shrink-0 ${wordmarkClass}`}>
      <span className="font-kare font-semibold text-[#FF005F]">Kudi</span>
      <span className="font-poppins font-semibold text-[#1C1917]">Pataka</span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF005F] rounded-sm shrink-0 cursor-pointer"
        aria-label="Kudi Pataka Home"
      >
        {content}
      </button>
    );
  }

  return <div className="inline-flex items-center shrink-0">{content}</div>;
};
