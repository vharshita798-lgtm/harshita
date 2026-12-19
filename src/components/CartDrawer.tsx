import React, { useState } from 'react';
import { CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import type { CartItem, Product } from '../types';
import { ImageFrame } from './ImageFrame';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  products: Product[];
  onClose: () => void;
  onUpdateQty: (productId: string, size: string, delta: number) => void;
  onRemoveItem: (productId: string, size: string) => void;
  onClearCart: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  products,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [orderConfirmedId, setOrderConfirmedId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const lineItems = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      return { ...item, product };
    })
    .filter((x): x is CartItem & { product: Product } => Boolean(x));

  const subtotal = lineItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const handleCheckoutRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const summaryLines = lineItems
        .map(
          (i) =>
            `${i.product.name} (Size ${i.size}) x${i.quantity} — ₹${(
              i.product.price * i.quantity
            ).toLocaleString('en-IN')}`
        )
        .join('\n');

      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: customerName,
          email: customerEmail,
          phone: customerPhone,
          productInterest: `Bag Order Request (₹${subtotal.toLocaleString('en-IN')})`,
          message: `Order Items:\n${summaryLines}`,
        }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not place order request.');
      }
      setOrderConfirmedId(data.id || 'KP-1042');
      onClearCart();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Checkout request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
    >
      <div className="bg-[#FFFBF7] w-full max-w-md h-full flex flex-col border-l border-[#EDE3D8] shadow-2xl">
        <div className="px-6 py-5 border-b border-[#EDE3D8] flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#1C1917]">Your Shopping Bag</h2>
          <button
            type="button"
            onClick={() => {
              setOrderConfirmedId('');
              onClose();
            }}
            className="p-2 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
            aria-label="Close shopping bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {orderConfirmedId ? (
            <div className="py-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#1E4D3B]/10 text-[#1E4D3B] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-semibold text-[#1C1917]">
                Order Request #{orderConfirmedId.slice(-5).toUpperCase()} Confirmed
              </h3>
              <p className="text-sm text-[#57534E] leading-relaxed">
                Packed with love, packed just for you. Our team has received your bag request and will share payment & dispatch confirmation shortly.
              </p>
            </div>
          ) : lineItems.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <p className="text-base font-medium text-[#1C1917]">Your bag is empty</p>
              <p className="text-sm text-[#57534E]">
                Explore our kurtis, convertible pieces, and sets to add items here.
              </p>
            </div>
          ) : (
            <>
              <ul className="space-y-4">
                {lineItems.map((item) => (
                  <li
                    key={`${item.productId}-${item.size}`}
                    className="flex gap-4 p-3 rounded-xl bg-white border border-[#EDE3D8]"
                  >
                    <ImageFrame
                      src={item.product.imageUrl}
                      alt={item.product.name}
                      placeholderLabel={item.product.name}
                      variant="product"
                      fit="cover"
                      className="w-20 h-24 rounded-lg shrink-0"
                    />
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#1C1917] truncate">
                            {item.product.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.productId, item.size)}
                            className="text-[#57534E] hover:text-[#FF005F] cursor-pointer"
                            aria-label={`Remove ${item.product.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-xs text-[#57534E] mt-0.5">Size: {item.size}</p>
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center border border-[#E2D6C8] rounded-md">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, item.size, -1)}
                            className="p-1.5 text-[#1C1917] hover:text-[#FF005F] cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-medium tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, item.size, 1)}
                            className="p-1.5 text-[#1C1917] hover:text-[#FF005F] cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <span className="text-sm font-semibold text-[#1C1917] tabular-nums">
                          ₹{(item.product.price * item.quantity).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <form onSubmit={handleCheckoutRequest} className="pt-4 border-t border-[#EDE3D8] space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1E4D3B]">
                  Order Details (COD / UPI Confirmation)
                </p>
                {error && (
                  <p className="text-xs text-[#B80045] bg-[#FFF1F3] p-2.5 rounded-md border border-[#FF005F]/30">
                    {error}
                  </p>
                )}
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2D6C8] rounded-md"
                />
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2D6C8] rounded-md"
                />
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone / WhatsApp Number"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2D6C8] rounded-md"
                />

                <div className="pt-2 flex items-center justify-between text-sm font-semibold">
                  <span>Subtotal</span>
                  <span className="tabular-nums text-base">
                    ₹{subtotal.toLocaleString('en-IN')}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-md bg-[#FF005F] text-white text-sm font-semibold hover:bg-[#D90051] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? 'Confirming...' : 'Place Order Request'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
