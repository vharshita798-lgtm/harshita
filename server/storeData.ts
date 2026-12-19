import fs from 'fs';
import path from 'path';
import type {
  Category,
  ColourOption,
  CustomerInquiry,
  NecklineOption,
  Product,
  StorePublicData,
  StoreSettings,
} from '../src/types.ts';

export interface StoreDatabase extends StorePublicData {
  inquiries: CustomerInquiry[];
  adminHash: string | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'store.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

function createInitialData(): StoreDatabase {
  const settings: StoreSettings = {
    marqueeText: 'Packed with love, packed just for you!',
    logoUrl: '',
    footerLogoUrl: '',
    logoAlt: 'Kudi Pataka',
    sizeChartImageUrl: '',
    sizeChartNote:
      'Compare your bust, waist, and hip measurements against our chart to find your exact Kudi Pataka fit.',
    bombBanner: {
      heading: 'The Convertible Kurti',
      description:
        'Our signature bomb piece — thoughtfully tailored to drape effortlessly from morning lectures to evening celebrations. Wear it styled as a classic kurti or cinched as a cropped silhouette.',
      ctaText: 'Shop Now',
      ctaCategorySlug: 'convertible-kurtis',
      imageUrl: '',
    },
    collectionsSection: {
      heading: 'Explore All Collections',
      subtitle:
        'Six curated moods crafted in breathable cottons, crisp linens, and celebratory hues for everyday Indian expression.',
    },
    inquiryForm: {
      heading: 'Speak With Our Styling Team',
      subheading:
        'Looking for custom sizing, bulk festive orders, or fit guidance? Send us a note and we will reply within one business day.',
      nameLabel: 'Full Name',
      emailLabel: 'Email Address',
      phoneLabel: 'Phone Number',
      interestLabel: 'Product Interest',
      messageLabel: 'Your Message',
      submitButtonText: 'Send Inquiry',
      confirmationMessage:
        'Thank you for writing to Kudi Pataka. Our styling team has received your inquiry and will connect with you shortly.',
      ownerEmail: '',
      ownerWhatsappNumber: '',
    },
    whyKudiPataka: {
      heading: 'Why Kudi Pataka',
      subtitle:
        'Contemporary Indian silhouettes designed for young women who refuse to choose between effortless comfort and expressive style.',
      paragraphs: [
        'Kudi Pataka was born from a simple desire: Indian everyday wear should feel as light, confident, and adaptable as the women wearing it. Every neckline, dart, and hem is patterned for real movement without sacrificing crisp tailoring.',
        'From convertible kurtis that transition across moods to breathable solid separates and princess-cut silhouettes, each piece is finished in small batches with careful attention to fabric weight and original dye vibrancy.',
      ],
      highlights: [
        {
          title: 'Convertible Craft',
          body: 'Multi-way silhouettes engineered with clean hidden closures so one piece creates multiple distinct looks.',
        },
        {
          title: 'Tailored Necklines',
          body: 'Signature halter, princess-cut, and square necklines drafted to flatter without fussy layering.',
        },
        {
          title: 'Packed With Love',
          body: 'Every order is quality-checked, steamed, and packed thoughtfully from our studio straight to your wardrobe.',
        },
      ],
    },
    footer: {
      brandDescription:
        'Modern Indian silhouettes designed for effortless everyday expression. Packed with love, packed just for you.',
      supportEmail: 'care@kudipataka.in',
      supportPhone: '+91 98200 00000',
      supportHours: 'Mon – Sat, 10:00 AM – 6:30 PM IST',
      instagramHandle: '@kudipataka.in',
      instagramUrl: 'https://www.instagram.com/',
      copyrightText: '© 2026 Kudi Pataka. All rights reserved.',
      shippingPolicy:
        'Orders are dispatched within 2–3 business days from our studio. Standard pan-India delivery takes 4–7 business days depending on your PIN code. Tracking details are shared via email and SMS once shipped.',
      returnPolicy:
        'We accept size exchanges and returns within 7 days of delivery for unworn, unwashed garments with original tags intact. Please reach out to care@kudipataka.in with your order details to initiate a pickup.',
      privacyPolicy:
        'Kudi Pataka collects your name, contact details, and inquiry messages solely to fulfill orders and respond to styling requests. Uploaded try-on photos are processed transiently for preview generation and are never shared or sold.',
    },
  };

  const categories: Category[] = [
    {
      id: 'cat-kurtis',
      name: 'Kurtis',
      slug: 'kurtis',
      description: 'Everyday tailored kurtis in breathable silhouettes.',
      imageUrl: '',
      order: 1,
    },
    {
      id: 'cat-tops',
      name: 'Tops',
      slug: 'tops',
      description: 'Short kurtis and crisp ethnic-modern tops.',
      imageUrl: '',
      order: 2,
    },
    {
      id: 'cat-convertible',
      name: 'Convertible Kurtis',
      slug: 'convertible-kurtis',
      description: 'Signature multi-way kurtis crafted for effortless restyling.',
      imageUrl: '',
      order: 3,
    },
    {
      id: 'cat-sets',
      name: 'Sets',
      slug: 'sets',
      description: 'Coordinated kurti and trouser sets ready for any mood.',
      imageUrl: '',
      order: 4,
    },
    {
      id: 'cat-halter',
      name: 'Halter Necks',
      slug: 'halter-necks',
      description: 'Clean shoulder-framing halter silhouettes with modern poise.',
      imageUrl: '',
      order: 5,
    },
    {
      id: 'cat-solids',
      name: 'Solids',
      slug: 'solids',
      description: 'Pure, saturated solids in signature Kudi Pataka shades.',
      imageUrl: '',
      order: 6,
    },
  ];

  const colours: ColourOption[] = [
    { id: 'col-pink', name: 'Rani Pink', hex: '#FF005F' },
    { id: 'col-peach', name: 'Soft Peach', hex: '#F6B8A8' },
    { id: 'col-cream', name: 'Ivory Cream', hex: '#F5EDE2' },
    { id: 'col-green', name: 'Botanical Green', hex: '#1E4D3B' },
    { id: 'col-white', name: 'Pure White', hex: '#FFFFFF' },
  ];

  const necklines: NecklineOption[] = [
    { id: 'neck-halter', name: 'Halter Neck' },
    { id: 'neck-princess', name: 'Princess Cut Neckline' },
    { id: 'neck-square', name: 'Square Neckline' },
  ];

  const now = new Date().toISOString();

  const products: Product[] = [
    {
      id: 'prod-bomb-convertible',
      name: 'Pataka Convertible Kurti',
      slug: 'pataka-convertible-kurti',
      description:
        'Our signature multi-way convertible kurti with concealed side ties so you can wear it long and fluid or cropped and structured.',
      price: 1699,
      categoryId: 'cat-convertible',
      colourId: 'col-pink',
      necklineId: 'neck-princess',
      inStock: true,
      sizes: ['XXS', 'XS', 'S', 'M', 'L', 'XL'],
      imageUrl: '',
      fabricNote: '100% Breathable Mul Cotton',
      createdAt: now,
    },
    {
      id: 'prod-peach-halter',
      name: 'Noor Halter Neck Kurti',
      slug: 'noor-halter-neck-kurti',
      description:
        'Clean halter neckline tailored with subtle princess darts for a sculpted daytime-to-evening drape.',
      price: 1299,
      categoryId: 'cat-halter',
      colourId: 'col-peach',
      necklineId: 'neck-halter',
      inStock: true,
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      imageUrl: '',
      fabricNote: 'Soft Cambric Cotton',
      createdAt: now,
    },
    {
      id: 'prod-green-square',
      name: 'Bagh Square Neck Kurti',
      slug: 'bagh-square-neck-kurti',
      description:
        'Botanical green straight-cut kurti featuring a flattering structured square neckline and crisp side slits.',
      price: 1199,
      categoryId: 'cat-kurtis',
      colourId: 'col-green',
      necklineId: 'neck-square',
      inStock: true,
      sizes: ['XXS', 'XS', 'S', 'M', 'L', 'XL'],
      imageUrl: '',
      fabricNote: 'Handloom Cotton Blend',
      createdAt: now,
    },
    {
      id: 'prod-cream-top',
      name: 'Misha Princess Cut Short Top',
      slug: 'misha-princess-cut-short-top',
      description:
        'Waist-skimming ethnic top in ivory cream with tailored princess seams designed to pair with high-rise denim or palazzos.',
      price: 899,
      categoryId: 'cat-tops',
      colourId: 'col-cream',
      necklineId: 'neck-princess',
      inStock: true,
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      imageUrl: '',
      fabricNote: 'Washed Cotton Linen',
      createdAt: now,
    },
    {
      id: 'prod-pink-set',
      name: 'Gulab Two-Piece Kurti Set',
      slug: 'gulab-two-piece-kurti-set',
      description:
        'Coordinated square-neck kurti and relaxed tapered trousers in signature Kudi Pataka pink.',
      price: 1949,
      categoryId: 'cat-sets',
      colourId: 'col-pink',
      necklineId: 'neck-square',
      inStock: true,
      sizes: ['XXS', 'XS', 'S', 'M', 'L', 'XL'],
      imageUrl: '',
      fabricNote: 'Pre-shrunk Modal Cotton',
      createdAt: now,
    },
    {
      id: 'prod-white-solid',
      name: 'Safed Solid Halter Top',
      slug: 'safed-solid-halter-top',
      description:
        'Minimalist pure white solid halter piece crafted with double-lined bodice structure for zero sheerness.',
      price: 949,
      categoryId: 'cat-solids',
      colourId: 'col-white',
      necklineId: 'neck-halter',
      inStock: true,
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      imageUrl: '',
      fabricNote: 'Double-Lined Fine Cotton',
      createdAt: now,
    },
  ];

  return {
    settings,
    categories,
    products,
    colours,
    necklines,
    inquiries: [],
    adminHash: null,
  };
}

export function ensureStorageDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function readStoreDb(): StoreDatabase {
  ensureStorageDirs();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialData();
    writeStoreDb(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
    const defaults = createInitialData();
    return {
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
        bombBanner: {
          ...defaults.settings.bombBanner,
          ...(parsed.settings?.bombBanner ?? {}),
        },
        collectionsSection: {
          ...defaults.settings.collectionsSection,
          ...(parsed.settings?.collectionsSection ?? {}),
        },
        inquiryForm: {
          ...defaults.settings.inquiryForm,
          ...(parsed.settings?.inquiryForm ?? {}),
        },
        whyKudiPataka: {
          ...defaults.settings.whyKudiPataka,
          ...(parsed.settings?.whyKudiPataka ?? {}),
        },
        footer: {
          ...defaults.settings.footer,
          ...(parsed.settings?.footer ?? {}),
        },
      },
      categories: Array.isArray(parsed.categories) ? parsed.categories : defaults.categories,
      products: Array.isArray(parsed.products) ? parsed.products : defaults.products,
      colours: Array.isArray(parsed.colours) ? parsed.colours : defaults.colours,
      necklines: Array.isArray(parsed.necklines) ? parsed.necklines : defaults.necklines,
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      adminHash: typeof parsed.adminHash === 'string' ? parsed.adminHash : null,
    };
  } catch {
    const initial = createInitialData();
    writeStoreDb(initial);
    return initial;
  }
}

export function writeStoreDb(db: StoreDatabase): void {
  ensureStorageDirs();
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function toPublicStoreData(db: StoreDatabase): StorePublicData {
  return {
    settings: db.settings,
    categories: [...db.categories].sort((a, b) => a.order - b.order),
    products: db.products,
    colours: db.colours,
    necklines: db.necklines,
  };
}
