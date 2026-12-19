import { useCallback, useEffect, useState } from 'react';
import type { CartItem, Product, StorePublicData } from './types';
import { MarqueeBar } from './components/MarqueeBar';
import { Header } from './components/Header';
import { BombProductBanner } from './components/BombProductBanner';
import { ExploreCollections } from './components/ExploreCollections';
import { InquirySection } from './components/InquirySection';
import { TryOnSection } from './components/TryOnSection';
import { Footer } from './components/Footer';
import { CollectionView } from './components/CollectionView';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { WhyKudiPatakaView } from './components/WhyKudiPatakaView';
import { AdminDashboard } from './components/AdminDashboard';
import { WhatsAppAiWidget } from './components/WhatsAppAiWidget';
import { SizeChartModal } from './components/SizeChartModal';

type ActiveView = 'home' | 'collection' | 'why' | 'admin';

function isAdminUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const normalizedPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const normalizedHash = window.location.hash.toLowerCase();
  return normalizedPath === '/admin' || normalizedHash === '#admin';
}

function clearAdminUrl(): void {
  if (typeof window !== 'undefined' && isAdminUrl()) {
    window.history.pushState({}, '', '/');
  }
}

export default function App() {
  const [store, setStore] = useState<StorePublicData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [activeView, setActiveView] = useState<ActiveView>(() => (isAdminUrl() ? 'admin' : 'home'));
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string>('all');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [tryOnProductId, setTryOnProductId] = useState<string>('');
  const [bagOpen, setBagOpen] = useState(false);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('kudi_pataka_bag');
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const syncRoute = () => {
      setActiveView((prev) => {
        if (isAdminUrl()) return 'admin';
        return prev === 'admin' ? 'home' : prev;
      });
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('kudi_pataka_bag', JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const loadStore = useCallback(async () => {
    try {
      const res = await fetch('/api/store');
      if (!res.ok) throw new Error('Could not load Kudi Pataka storefront.');
      const data = (await res.json()) as StorePublicData;
      setStore(data);
      if (data.products[0]) {
        setTryOnProductId((prev) => prev || data.products[0].id);
      }
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load store.');
    }
  }, []);

  useEffect(() => {
    void loadStore();
  }, [loadStore]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateHome = () => {
    clearAdminUrl();
    setActiveView('home');
    scrollToTop();
  };

  const navigateCategory = (slug: string) => {
    clearAdminUrl();
    setSelectedCategorySlug(slug || 'all');
    setActiveView('collection');
    scrollToTop();
  };

  const navigateWhy = () => {
    clearAdminUrl();
    setActiveView('why');
    scrollToTop();
  };

  const navigateContact = () => {
    clearAdminUrl();
    setActiveView('home');
    setTimeout(() => {
      document.getElementById('contact-us')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleTryOnProduct = (productId: string) => {
    clearAdminUrl();
    setTryOnProductId(productId);
    setActiveView('home');
    setTimeout(() => {
      document.getElementById('ai-try-on')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleAddToBag = (productId: string, size: string) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === productId && i.size === size);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { productId, size, quantity: 1 }];
    });
    setBagOpen(true);
  };

  const handleUpdateQty = (productId: string, size: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.size === size
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string, size: string) => {
    setCart((prev) => prev.filter((item) => !(item.productId === productId && item.size === size)));
  };

  if (loadError) {
    return (
      <div className="min-h-screen bg-[#FFFBF7] flex items-center justify-center p-6 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-xl font-semibold text-[#1C1917]">Unable to Load Storefront</h1>
          <p className="text-sm text-[#57534E]">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoadError('');
              void loadStore();
            }}
            className="px-5 py-2.5 rounded-md bg-[#FF005F] text-white text-sm font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!store) {
    return (
      <div className="min-h-screen bg-[#FFFBF7] flex items-center justify-center p-6">
        <p className="text-sm text-[#57534E]">Loading Kudi Pataka...</p>
      </div>
    );
  }

  const totalBagCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFBF7] text-[#1C1917]">
      {/* SECTION 1: SCROLLING MARQUEE */}
      <MarqueeBar text={store.settings.marqueeText} />

      {/* SECTION 2: HEADER */}
      <Header
        logoUrl={store.settings.logoUrl}
        logoAlt={store.settings.logoAlt}
        categories={store.categories}
        bagCount={totalBagCount}
        activeView={activeView}
        onNavigateHome={navigateHome}
        onSelectCategory={navigateCategory}
        onNavigateWhy={navigateWhy}
        onNavigateContact={navigateContact}
        onOpenBag={() => setBagOpen(true)}
        onOpenSizeChart={() => setSizeChartOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'home' && (
          <>
            {/* SECTION 3: PROMOTIONAL BANNER ONE – BOMB PRODUCT */}
            <BombProductBanner
              banner={store.settings.bombBanner}
              onShopNow={navigateCategory}
            />

            {/* SECTION 4: PROMOTIONAL BANNER TWO – EXPLORE ALL COLLECTIONS */}
            <ExploreCollections
              section={store.settings.collectionsSection}
              categories={store.categories}
              onSelectCategory={navigateCategory}
            />

            {/* SECTION 5: CUSTOMER INQUIRY FORM */}
            <InquirySection
              formConfig={store.settings.inquiryForm}
              categories={store.categories}
              products={store.products}
            />

            {/* SECTION 6: TRY-ON FEATURE */}
            <TryOnSection
              products={store.products}
              categories={store.categories}
              colours={store.colours}
              necklines={store.necklines}
              selectedProductId={tryOnProductId || store.products[0]?.id || ''}
              onSelectProductId={setTryOnProductId}
            />
          </>
        )}

        {activeView === 'collection' && (
          <CollectionView
            categories={store.categories}
            products={store.products}
            colours={store.colours}
            necklines={store.necklines}
            selectedCategorySlug={selectedCategorySlug}
            onSelectCategorySlug={setSelectedCategorySlug}
            onSelectProduct={setActiveProduct}
            onTryOnProduct={handleTryOnProduct}
          />
        )}

        {activeView === 'why' && (
          <WhyKudiPatakaView
            content={store.settings.whyKudiPataka}
            onExploreCollections={() => navigateCategory('all')}
          />
        )}

        {activeView === 'admin' && (
          <AdminDashboard
            store={store}
            initialTab="products"
            onStoreUpdated={setStore}
            onExitAdmin={navigateHome}
          />
        )}
      </main>

      {/* SECTION 7: FOOTER */}
      <Footer
        logoUrl={store.settings.footerLogoUrl || ''}
        logoAlt={store.settings.logoAlt}
        footer={store.settings.footer}
        categories={store.categories}
        onSelectCategory={navigateCategory}
        onNavigateWhy={navigateWhy}
        onNavigateContact={navigateContact}
      />

      {/* Product Detail Modal */}
      <ProductModal
        key={activeProduct?.id ?? 'none'}
        product={activeProduct}
        category={store.categories.find((c) => c.id === activeProduct?.categoryId)}
        colour={store.colours.find((c) => c.id === activeProduct?.colourId)}
        neckline={store.necklines.find((n) => n.id === activeProduct?.necklineId)}
        onClose={() => setActiveProduct(null)}
        onAddToBag={handleAddToBag}
        onTryOn={handleTryOnProduct}
        onOpenSizeChart={() => setSizeChartOpen(true)}
      />

      {/* Slide-Over Shopping Bag Drawer */}
      <CartDrawer
        open={bagOpen}
        items={cart}
        products={store.products}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
      />

      {/* Floating Lower-Right WhatsApp AI Agent */}
      <WhatsAppAiWidget
        ownerWhatsappNumber={store.settings.inquiryForm.ownerWhatsappNumber || ''}
        onNavigateContact={navigateContact}
      />

      {/* Size Chart Modal */}
      <SizeChartModal
        open={sizeChartOpen}
        imageUrl={store.settings.sizeChartImageUrl || ''}
        note={store.settings.sizeChartNote || ''}
        onClose={() => setSizeChartOpen(false)}
      />
    </div>
  );
}
