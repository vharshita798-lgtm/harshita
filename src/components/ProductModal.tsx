import React, { useState } from 'react';
import { Ruler, ShoppingBag, Wand2, X } from 'lucide-react';
import type { Category, ColourOption, NecklineOption, Product } from '../types';
import { ImageFrame } from './ImageFrame';

interface ProductModalProps {
  product: Product | null;
  category?: Category;
  colour?: ColourOption;
  neckline?: NecklineOption;
  onClose: () => void;
  onAddToBag: (productId: string, size: string) => void;
  onTryOn: (productId: string) => void;
  onOpenSizeChart: () => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  category,
  colour,
  neckline,
  onClose,
  onAddToBag,
  onTryOn,
  onOpenSizeChart,
}) => {
  const [selectedSize, setSelectedSize] = useState<string>(product?.sizes[0] || 'M');

  if (!product) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="bg-[#FFFBF7] border border-[#EDE3D8] rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-12 max-h-[90vh] overflow-y-auto">
        <div className="md:col-span-6 bg-[#FAF2EA]">
          <ImageFrame
            src={product.imageUrl}
            alt={product.name}
            placeholderLabel={product.name}
            placeholderSublabel="Garment photograph coming soon."
            variant="product"
            fit="cover"
            className="w-full h-full min-h-[320px] md:min-h-[440px]"
          />
        </div>

        <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-start justify-between gap-4">
              <p className="text-xs font-medium text-[#57534E]">
                {category?.name || 'Kudi Pataka'} · {neckline?.name || 'Tailored'} ·{' '}
                <span className={product.inStock ? 'text-[#1E4D3B]' : 'text-[#B80045]'}>
                  {product.inStock ? 'In Stock' : 'Sold Out'}
                </span>
              </p>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 -mr-1.5 -mt-1.5 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                aria-label="Close product view"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2 id="product-modal-title" className="text-2xl font-semibold text-[#1C1917] mt-2">
              {product.name}
            </h2>

            <p className="text-xl font-semibold text-[#FF005F] mt-2 tabular-nums">
              ₹{product.price.toLocaleString('en-IN')}
            </p>

            <p className="text-sm text-[#44403C] mt-4 leading-relaxed">{product.description}</p>

            <div className="mt-4 space-y-2 text-xs text-[#57534E]">
              {colour && (
                <div className="flex items-center gap-2">
                  <span className="font-medium text-[#1C1917]">Colour:</span>
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-[#D6C6B6]"
                    style={{ backgroundColor: colour.hex }}
                  />
                  <span>{colour.name}</span>
                </div>
              )}
              {product.fabricNote && (
                <div>
                  <span className="font-medium text-[#1C1917]">Fabric:</span> {product.fabricNote}
                </div>
              )}
            </div>

            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1C1917] mb-2">
                Select Size
              </p>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`min-w-[44px] h-10 px-3 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                      selectedSize === size
                        ? 'bg-[#1C1917] text-white border-[#1C1917]'
                        : 'bg-white text-[#1C1917] border-[#E2D6C8] hover:border-[#FF005F]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onOpenSizeChart}
                className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#78716C] hover:text-[#1C1917] underline underline-offset-4 transition-colors cursor-pointer"
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>Size Guide</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-[#EDE3D8]">
            <button
              type="button"
              disabled={!product.inStock}
              onClick={() => {
                onAddToBag(product.id, selectedSize);
                onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-[#FF005F] text-white text-sm font-semibold hover:bg-[#D90051] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{product.inStock ? 'Add to Bag' : 'Currently Out of Stock'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onTryOn(product.id);
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-md bg-white border border-[#E2D6C8] text-[#1C1917] text-sm font-medium hover:border-[#FF005F] hover:text-[#FF005F] transition-colors cursor-pointer"
            >
              <Wand2 className="w-4 h-4" />
              <span>Try On With AI Stylist</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
