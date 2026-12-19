import React, { useState } from 'react';
import { ImagePlus } from 'lucide-react';

interface ImageFrameProps {
  src?: string;
  alt: string;
  placeholderLabel: string;
  placeholderSublabel?: string;
  className?: string;
  imgClassName?: string;
  fit?: 'cover' | 'contain';
  variant?: 'banner' | 'cutout' | 'product';
  onPlaceholderAction?: () => void;
  actionLabel?: string;
}

export const ImageFrame: React.FC<ImageFrameProps> = ({
  src,
  alt,
  placeholderLabel,
  placeholderSublabel,
  className = '',
  imgClassName = '',
  fit = 'cover',
  variant = 'product',
  onPlaceholderAction,
  actionLabel,
}) => {
  const [hasError, setHasError] = useState(false);

  const showPlaceholder = !src || hasError;

  if (!showPlaceholder && src) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className={`w-full h-full ${fit === 'contain' ? 'object-contain' : 'object-cover'} ${imgClassName}`}
        />
      </div>
    );
  }

  const surfaceBg =
    variant === 'banner'
      ? 'bg-gradient-to-br from-[#FFE8DF] via-[#FAF2EA] to-[#F3E5D8]'
      : variant === 'cutout'
        ? 'bg-[#FAF2EA]'
        : 'bg-[#FAF2EA]';

  return (
    <div
      className={`relative flex flex-col items-center justify-center text-center p-6 border border-[#E7DDD2] ${surfaceBg} ${className}`}
      role="img"
      aria-label={alt}
    >
      <div className="w-12 h-12 rounded-full border border-[#D8C8B8] bg-white/80 flex items-center justify-center text-[#1E4D3B] mb-3">
        <ImagePlus className="w-5 h-5" strokeWidth={1.5} />
      </div>
      <p className="text-sm font-medium text-[#1C1917] max-w-[22ch] leading-snug">
        {placeholderLabel}
      </p>
      {placeholderSublabel && (
        <p className="text-xs text-[#57534E] mt-1.5 max-w-[26ch] leading-relaxed">
          {placeholderSublabel}
        </p>
      )}
      {onPlaceholderAction && actionLabel && (
        <button
          type="button"
          onClick={onPlaceholderAction}
          className="mt-4 px-3.5 py-2 text-xs font-medium text-[#1E4D3B] bg-white border border-[#1E4D3B]/25 rounded-md hover:border-[#FF005F] hover:text-[#FF005F] transition-colors cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
