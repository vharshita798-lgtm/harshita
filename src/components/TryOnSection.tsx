import React, { useEffect, useRef, useState } from 'react';
import { Loader2, SlidersHorizontal, Upload, Wand2 } from 'lucide-react';
import type { Category, ColourOption, NecklineOption, Product, TryOnAnalysisResult } from '../types';
import { ImageFrame } from './ImageFrame';

interface TryOnSectionProps {
  products: Product[];
  categories: Category[];
  colours: ColourOption[];
  necklines: NecklineOption[];
  selectedProductId: string;
  onSelectProductId: (id: string) => void;
}

export const TryOnSection: React.FC<TryOnSectionProps> = ({
  products,
  categories,
  colours,
  necklines,
  selectedProductId,
  onSelectProductId,
}) => {
  const [customerPhotoDataUrl, setCustomerPhotoDataUrl] = useState<string>('');
  const [customerFileName, setCustomerFileName] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [analysis, setAnalysis] = useState<TryOnAnalysisResult | null>(null);

  const [overlayScale, setOverlayScale] = useState(1);
  const [overlayOpacity, setOverlayOpacity] = useState(0.82);
  const [overlayOffsetY, setOverlayOffsetY] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeProduct =
    products.find((p) => p.id === selectedProductId) || products[0] || null;
  const activeCategory = categories.find((c) => c.id === activeProduct?.categoryId);
  const activeColour = colours.find((c) => c.id === activeProduct?.colourId);
  const activeNeckline = necklines.find((n) => n.id === activeProduct?.necklineId);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPG, PNG, or WEBP photograph.');
      return;
    }
    if (file.size > 7.5 * 1024 * 1024) {
      setError('Please select a photograph smaller than 7.5 MB.');
      return;
    }

    setError('');
    setAnalysis(null);
    setCustomerFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomerPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRunTryOn = async () => {
    if (!customerPhotoDataUrl || !activeProduct) {
      setError('Upload your photograph and choose a kurti style first.');
      return;
    }

    setLoading(true);
    setError('');
    setOverlayScale(1);
    setOverlayOpacity(0.82);
    setOverlayOffsetY(0);

    try {
      const res = await fetch('/api/try-on', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerPhotoDataUrl,
          productId: activeProduct.id,
        }),
      });
      const data = (await res.json()) as TryOnAnalysisResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate AI try-on analysis.');
      }
      setAnalysis(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Virtual try-on request failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !customerPhotoDataUrl) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const customerImg = new Image();
    customerImg.crossOrigin = 'anonymous';
    customerImg.onload = () => {
      const maxW = 640;
      const ratio = customerImg.height / customerImg.width;
      canvas.width = maxW;
      canvas.height = Math.round(maxW * ratio);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(customerImg, 0, 0, canvas.width, canvas.height);

      if (analysis && activeProduct?.imageUrl) {
        const garmentImg = new Image();
        garmentImg.crossOrigin = 'anonymous';
        garmentImg.onload = () => {
          const p = analysis.garmentPlacement;
          const drawW = canvas.width * Math.min(0.9, Math.max(0.2, p.torsoWidthRatio)) * overlayScale;
          const aspect = garmentImg.height / garmentImg.width;
          const targetH = Math.max(
            canvas.height * Math.max(0.2, p.hemY - p.shoulderY) * overlayScale,
            drawW * aspect * 0.75
          );
          const centerX = canvas.width * p.centerX;
          const topY = canvas.height * p.shoulderY + overlayOffsetY;

          ctx.save();
          ctx.translate(centerX, topY + targetH / 2);
          ctx.rotate((p.angleDeg * Math.PI) / 180);
          ctx.globalAlpha = overlayOpacity;
          ctx.drawImage(garmentImg, -drawW / 2, -targetH / 2, drawW, targetH);
          ctx.restore();
        };
        garmentImg.src = activeProduct.imageUrl;
      }
    };
    customerImg.src = customerPhotoDataUrl;
  }, [customerPhotoDataUrl, analysis, activeProduct?.imageUrl, overlayScale, overlayOpacity, overlayOffsetY]);

  return (
    <section
      id="ai-try-on"
      className="w-full py-16 md:py-24 bg-[#FFFBF7]"
      aria-labelledby="try-on-heading"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10 md:mb-12">
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#FF005F] mb-2">
            AI Styling Studio
          </p>
          <h2
            id="try-on-heading"
            className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#1C1917] tracking-tight text-balance"
          >
            Virtual Kurti Try-On & Outfit Pairing
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#57534E] leading-relaxed">
            Upload your photograph and select any Kudi Pataka piece to preview placement, silhouette harmony, and curated accessory pairings powered by Gemini vision AI.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Controls: Photo Upload + Kurti Picker */}
          <div className="lg:col-span-5 bg-white border border-[#EDE3D8] rounded-2xl p-6 space-y-6">
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-[#1E4D3B] mb-2">
                1. Upload Your Photograph
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUpload}
                className="sr-only"
                id="tryon-photo-upload"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full border border-dashed border-[#D6C6B6] hover:border-[#FF005F] bg-[#FAF2EA]/60 rounded-xl p-5 text-center transition-colors cursor-pointer"
              >
                <Upload className="w-5 h-5 mx-auto text-[#FF005F] mb-2" />
                <p className="text-sm font-medium text-[#1C1917]">
                  {customerFileName ? customerFileName : 'Choose a clear front-facing photo'}
                </p>
                <p className="text-xs text-[#57534E] mt-1">JPG, PNG, or WEBP up to 7.5 MB</p>
              </button>
            </div>

            <div>
              <label
                htmlFor="tryon-product-select"
                className="block text-xs font-semibold uppercase tracking-wider text-[#1E4D3B] mb-2"
              >
                2. Select a Kudi Pataka Style
              </label>
              <select
                id="tryon-product-select"
                value={activeProduct?.id || ''}
                onChange={(e) => {
                  onSelectProductId(e.target.value);
                  setAnalysis(null);
                }}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md text-[#1C1917] focus:outline-none focus:border-[#FF005F]"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — ₹{p.price.toLocaleString('en-IN')}
                  </option>
                ))}
              </select>

              {activeProduct && (
                <div className="mt-4 flex items-center gap-4 p-3 rounded-xl bg-[#FAF2EA]/60 border border-[#EDE3D8]">
                  <ImageFrame
                    src={activeProduct.imageUrl}
                    alt={activeProduct.name}
                    placeholderLabel="No Garment Photo"
                    variant="product"
                    fit="cover"
                    className="w-16 h-20 rounded-lg shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1C1917] truncate">
                      {activeProduct.name}
                    </p>
                    <p className="text-xs text-[#57534E] mt-0.5">
                      {activeCategory?.name || 'Kurti'} · {activeColour?.name || 'Signature'} ·{' '}
                      {activeNeckline?.name || 'Tailored'}
                    </p>
                    <p className="text-sm font-semibold text-[#FF005F] mt-1 tabular-nums">
                      ₹{activeProduct.price.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-[#FFF1F3] border border-[#FF005F]/30 text-xs sm:text-sm text-[#B80045]"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleRunTryOn}
              disabled={loading || !customerPhotoDataUrl || !activeProduct}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-md bg-[#FF005F] text-white text-sm font-semibold hover:bg-[#D90051] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing Fit & Pairing...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>Generate AI Try-On & Pairings</span>
                </>
              )}
            </button>
          </div>

          {/* Right Preview & AI Pairing Results */}
          <div className="lg:col-span-7 bg-white border border-[#EDE3D8] rounded-2xl p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-2">
                  Preview Canvas
                </p>
                {customerPhotoDataUrl ? (
                  <div className="rounded-xl overflow-hidden border border-[#EDE3D8] bg-[#FAF2EA]">
                    <canvas
                      ref={canvasRef}
                      className="w-full h-auto block"
                      aria-label="Virtual try-on canvas preview"
                    />
                  </div>
                ) : (
                  <div className="aspect-[3/4] rounded-xl border border-[#EDE3D8] bg-[#FAF2EA] flex flex-col items-center justify-center p-6 text-center">
                    <p className="text-sm font-medium text-[#1C1917]">
                      Your photo preview appears here
                    </p>
                    <p className="text-xs text-[#57534E] mt-1.5 max-w-[26ch]">
                      Upload your photograph on the left and run the AI stylist to preview the garment fit.
                    </p>
                  </div>
                )}

                {analysis && activeProduct?.imageUrl && (
                  <div className="mt-4 p-3.5 rounded-xl bg-[#FAF2EA]/70 border border-[#EDE3D8] space-y-3">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#1C1917]">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF005F]" />
                      <span>Adjust Garment Overlay Fit</span>
                    </div>
                    <div className="grid grid-cols-3 gap-3 text-[11px] text-[#57534E]">
                      <label className="block">
                        <span>Scale</span>
                        <input
                          type="range"
                          min="0.65"
                          max="1.45"
                          step="0.05"
                          value={overlayScale}
                          onChange={(e) => setOverlayScale(Number(e.target.value))}
                          className="w-full accent-[#FF005F] mt-1"
                        />
                      </label>
                      <label className="block">
                        <span>Vertical</span>
                        <input
                          type="range"
                          min="-80"
                          max="80"
                          step="4"
                          value={overlayOffsetY}
                          onChange={(e) => setOverlayOffsetY(Number(e.target.value))}
                          className="w-full accent-[#FF005F] mt-1"
                        />
                      </label>
                      <label className="block">
                        <span>Opacity</span>
                        <input
                          type="range"
                          min="0.3"
                          max="1"
                          step="0.05"
                          value={overlayOpacity}
                          onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                          className="w-full accent-[#FF005F] mt-1"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>

              <div className="md:col-span-6 space-y-5">
                {analysis ? (
                  <>
                    <div>
                      <h3 className="text-base font-semibold text-[#1C1917]">
                        Fit & Drape Preview
                      </h3>
                      <p className="text-sm text-[#44403C] mt-1.5 leading-relaxed">
                        {analysis.summary}
                      </p>
                      <p className="text-xs sm:text-sm text-[#57534E] mt-2 leading-relaxed">
                        {analysis.fitNotes}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#EDE3D8]">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[#1E4D3B]">
                        Colour Harmony
                      </h4>
                      <p className="text-xs sm:text-sm text-[#44403C] mt-1 leading-relaxed">
                        {analysis.colorHarmony}
                      </p>
                    </div>

                    {!analysis.hasProductImage && (
                      <p className="text-xs text-[#57534E] bg-[#FAF2EA] p-3 rounded-lg border border-[#EDE3D8]">
                        Note: Upload the garment photograph for this kurti in the Admin Dashboard to enable visual garment overlay directly on your photo.
                      </p>
                    )}

                    <div className="pt-4 border-t border-[#EDE3D8]">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[#FF005F] mb-3">
                        Outfit-Pairing Suggestions
                      </h4>
                      <ul className="space-y-3">
                        {analysis.pairingSuggestions.map((pair, idx) => (
                          <li
                            key={idx}
                            className="p-3 rounded-lg bg-[#FFFBF7] border border-[#EDE3D8]"
                          >
                            <p className="text-xs font-semibold text-[#1C1917]">
                              {pair.category} · {pair.item}
                            </p>
                            <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
                              {pair.reason}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                ) : (
                  <div className="py-10 text-left space-y-3">
                    <h3 className="text-base font-semibold text-[#1C1917]">
                      What You Will Receive
                    </h3>
                    <ul className="space-y-2.5 text-sm text-[#57534E]">
                      <li>1. Live garment alignment overlay when the kurti photograph is uploaded.</li>
                      <li>2. Neckline, shoulder, and silhouette fit assessment tailored to your photo.</li>
                      <li>3. Four curated Indian styling & accessory pairing suggestions.</li>
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
