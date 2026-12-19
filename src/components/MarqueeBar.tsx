import React from 'react';

interface MarqueeBarProps {
  text: string;
}

export const MarqueeBar: React.FC<MarqueeBarProps> = ({ text }) => {
  const displayText = text.trim() || 'Packed with love, packed just for you!';
  const repeated = Array.from({ length: 8 }, (_, idx) => idx);

  return (
    <div
      className="w-full h-9 bg-[#FF005F] text-white overflow-hidden flex items-center select-none"
      role="region"
      aria-label="Store announcement"
    >
      <div className="animate-kp-marquee items-center">
        {repeated.map((idx) => (
          <span
            key={idx}
            className="text-xs sm:text-[13px] font-medium tracking-wide whitespace-nowrap px-8"
          >
            {displayText}
          </span>
        ))}
      </div>
    </div>
  );
};
