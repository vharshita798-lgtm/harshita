import React from 'react';
import { X } from 'lucide-react';
import { ImageFrame } from './ImageFrame';

interface SizeChartModalProps {
  open: boolean;
  imageUrl: string;
  note: string;
  onClose: () => void;
  onOpenAdminSizeChart?: () => void;
}

export const SizeChartModal: React.FC<SizeChartModalProps> = ({
  open,
  imageUrl,
  note,
  onClose,
  onOpenAdminSizeChart,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-chart-modal-title"
    >
      <div className="bg-[#FFFBF7] border border-[#EDE3D8] rounded-2xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E4D3B] mb-1">
              Fit & Measurements
            </p>
            <h2
              id="size-chart-modal-title"
              className="text-xl sm:text-2xl font-semibold text-[#1C1917]"
            >
              Kudi Pataka Size Chart
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 -mr-1.5 -mt-1.5 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
            aria-label="Close size chart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {note && (
          <p className="text-sm text-[#57534E] leading-relaxed">{note}</p>
        )}

        <ImageFrame
          src={imageUrl}
          alt="Kudi Pataka Size Chart"
          placeholderLabel="Size Chart Not Uploaded Yet"
          placeholderSublabel="Upload your original size chart photograph in Admin → Size Chart."
          actionLabel={onOpenAdminSizeChart ? 'Upload Size Chart in Admin' : undefined}
          onPlaceholderAction={
            onOpenAdminSizeChart
              ? () => {
                  onClose();
                  onOpenAdminSizeChart();
                }
              : undefined
          }
          variant="cutout"
          fit="contain"
          className="w-full min-h-[280px] max-h-[60vh] rounded-xl bg-white"
        />

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-medium bg-[#1C1917] text-white rounded-md hover:bg-[#333] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
