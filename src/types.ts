export interface BombBannerSettings {
  heading: string;
  description: string;
  ctaText: string;
  ctaCategorySlug: string;
  imageUrl: string;
}

export interface CollectionsSectionSettings {
  heading: string;
  subtitle: string;
}

export interface InquiryFormSettings {
  heading: string;
  subheading: string;
  nameLabel: string;
  emailLabel: string;
  phoneLabel: string;
  interestLabel: string;
  messageLabel: string;
  submitButtonText: string;
  confirmationMessage: string;
  ownerEmail: string;
  ownerWhatsappNumber: string;
}

export interface WhyKudiPatakaSettings {
  heading: string;
  subtitle: string;
  paragraphs: string[];
  highlights: { title: string; body: string }[];
}

export interface FooterSettings {
  brandDescription: string;
  supportEmail: string;
  supportPhone: string;
  supportHours: string;
  instagramHandle: string;
  instagramUrl: string;
  copyrightText: string;
  shippingPolicy: string;
  returnPolicy: string;
  privacyPolicy: string;
}

export interface StoreSettings {
  marqueeText: string;
  logoUrl: string;
  footerLogoUrl: string;
  logoAlt: string;
  sizeChartImageUrl: string;
  sizeChartNote: string;
  bombBanner: BombBannerSettings;
  collectionsSection: CollectionsSectionSettings;
  inquiryForm: InquiryFormSettings;
  whyKudiPataka: WhyKudiPatakaSettings;
  footer: FooterSettings;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  order: number;
}

export interface ColourOption {
  id: string;
  name: string;
  hex: string;
}

export interface NecklineOption {
  id: string;
  name: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  categoryId: string;
  colourId: string;
  necklineId: string;
  inStock: boolean;
  sizes: string[];
  imageUrl: string;
  fabricNote: string;
  createdAt: string;
}

export interface CustomerInquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  productInterest: string;
  message: string;
  status: 'new' | 'replied' | 'archived';
  createdAt: string;
}

export interface StorePublicData {
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  colours: ColourOption[];
  necklines: NecklineOption[];
}

export interface CartItem {
  productId: string;
  size: string;
  quantity: number;
}

export interface GarmentPlacement {
  centerX: number;
  shoulderY: number;
  torsoWidthRatio: number;
  hemY: number;
  angleDeg: number;
}

export interface PairingSuggestion {
  category: string;
  item: string;
  reason: string;
}

export interface TryOnAnalysisResult {
  summary: string;
  fitNotes: string;
  colorHarmony: string;
  garmentPlacement: GarmentPlacement;
  pairingSuggestions: PairingSuggestion[];
  hasProductImage: boolean;
}
