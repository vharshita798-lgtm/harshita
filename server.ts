import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  ensureStorageDirs,
  readStoreDb,
  toPublicStoreData,
  UPLOADS_DIR,
  writeStoreDb,
} from './server/storeData.ts';
import type {
  Category,
  ColourOption,
  CustomerInquiry,
  NecklineOption,
  Product,
  StoreSettings,
} from './src/types.ts';

const PORT = 3000;
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim() || process.env.ADMIN_PASSCODE?.trim();
  if (configured) {
    return crypto.createHash('sha256').update(`kudi-pataka-session:${configured}`).digest('hex');
  }
  return EPHEMERAL_SESSION_SECRET;
}

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasscodeHash(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  const derivedBuf = crypto.scryptSync(passcode, salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derivedBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, storedBuf);
}

function verifyEnvPasscode(candidate: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function createAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      exp: Date.now() + 1000 * 60 * 60 * 12,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function extractBearerToken(req: express.Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice('Bearer '.length).trim();
}

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

function isSafeString(val: unknown, maxLen: number): val is string {
  return typeof val === 'string' && val.trim().length > 0 && val.trim().length <= maxLen;
}

function sanitizeImageUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/uploads/')) {
    const filename = trimmed.slice('/uploads/'.length);
    if (/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(filename)) {
      return trimmed;
    }
  }
  return '';
}

function normalizeWhatsappDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return '';
  return digits;
}

function buildWhatsAppUrl(rawPhone: string, message: string): string | null {
  const digits = normalizeWhatsappDigits(rawPhone);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

async function trySendInquiryEmail(
  toEmail: string,
  inquiry: CustomerInquiry
): Promise<boolean> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
    return false;
  }
  const fromEmail =
    process.env.INQUIRY_FROM_EMAIL?.trim() || 'Kudi Pataka <onboarding@resend.dev>';
  const textBody = [
    `New Kudi Pataka Customer Inquiry`,
    ``,
    `Name: ${inquiry.name}`,
    `Email: ${inquiry.email}`,
    `Phone: ${inquiry.phone}`,
    `Product Interest: ${inquiry.productInterest}`,
    `Submitted At: ${inquiry.createdAt}`,
    ``,
    `Message:`,
    inquiry.message,
  ].join('\n');

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: inquiry.email,
        subject: `New Inquiry: ${inquiry.productInterest} — ${inquiry.name}`,
        text: textBody,
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

function parseDataImage(dataUrl: string): { mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; buffer: Buffer; base64: string } | null {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  const rawMime = match[1] === 'image/jpg' ? 'image/jpeg' : (match[1] as 'image/jpeg' | 'image/png' | 'image/webp');
  const base64 = match[2];
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length === 0 || buffer.length > 12 * 1024 * 1024) {
    return null;
  }
  return { mimeType: rawMime, buffer, base64 };
}

function getUploadedFileIfExists(imageUrl: string): { mimeType: string; base64: string } | null {
  const safe = sanitizeImageUrl(imageUrl);
  if (!safe) return null;
  const filename = safe.slice('/uploads/'.length);
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    return null;
  }
  const ext = path.extname(filename).toLowerCase();
  const mimeType =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const base64 = fs.readFileSync(resolved).toString('base64');
  return { mimeType, base64 };
}

async function startServer(): Promise<void> {
  ensureStorageDirs();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '20mb' }));

  app.get('/uploads/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(filename)) {
      res.status(404).end();
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  app.get('/api/store', (_req, res) => {
    const db = readStoreDb();
    res.json(toPublicStoreData(db));
  });

  app.get('/api/admin/status', (req, res) => {
    const db = readStoreDb();
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const envControlled = Boolean(envPass);
    const needsClaim = !envControlled && !db.adminHash;
    const authenticated = verifyAdminToken(extractBearerToken(req));
    res.json({
      envControlled,
      needsClaim,
      authenticated,
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const db = readStoreDb();
    if (process.env.ADMIN_PASSCODE?.trim()) {
      res.status(403).json({ error: 'Admin passcode is managed via environment settings.' });
      return;
    }
    if (db.adminHash) {
      res.status(409).json({ error: 'Admin password has already been claimed.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Choose an admin password between 6 and 128 characters.' });
      return;
    }
    db.adminHash = hashPasscode(password);
    writeStoreDb(db);
    res.json({ token: createAdminToken() });
  });

  app.post('/api/admin/login', (req, res) => {
    const db = readStoreDb();
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password) {
      res.status(400).json({ error: 'Please enter the admin password.' });
      return;
    }
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      if (!verifyEnvPasscode(password, envPass)) {
        res.status(401).json({ error: 'Incorrect admin passcode.' });
        return;
      }
      res.json({ token: createAdminToken() });
      return;
    }
    if (!db.adminHash) {
      res.status(400).json({ error: 'Admin password has not been set up yet.' });
      return;
    }
    if (!verifyPasscodeHash(password, db.adminHash)) {
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }
    res.json({ token: createAdminToken() });
  });

  app.post('/api/upload', requireAdmin, (req, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const parsed = parseDataImage(dataUrl);
    if (!parsed) {
      res.status(400).json({
        error: 'Invalid image upload. Please upload a PNG, JPG, or WEBP image under 12 MB.',
      });
      return;
    }
    try {
      ensureStorageDirs();
      const ext =
        parsed.mimeType === 'image/png' ? 'png' : parsed.mimeType === 'image/webp' ? 'webp' : 'jpg';
      const filename = `kp_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const resolved = path.resolve(UPLOADS_DIR, filename);
      if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload path.' });
        return;
      }
      fs.writeFileSync(resolved, parsed.buffer);
      res.json({ url: `/uploads/${filename}` });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not save uploaded image.';
      res.status(500).json({ error: `Upload failed on server: ${msg}` });
    }
  });

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const db = readStoreDb();
    const incoming = req.body as Partial<StoreSettings>;
    const current = db.settings;

    const nextSettings: StoreSettings = {
      marqueeText: isSafeString(incoming.marqueeText, 240)
        ? incoming.marqueeText.trim()
        : current.marqueeText,
      logoUrl:
        typeof incoming.logoUrl === 'string'
          ? sanitizeImageUrl(incoming.logoUrl)
          : current.logoUrl,
      footerLogoUrl:
        typeof incoming.footerLogoUrl === 'string'
          ? sanitizeImageUrl(incoming.footerLogoUrl)
          : current.footerLogoUrl,
      logoAlt: isSafeString(incoming.logoAlt, 120) ? incoming.logoAlt.trim() : current.logoAlt,
      sizeChartImageUrl:
        typeof incoming.sizeChartImageUrl === 'string'
          ? sanitizeImageUrl(incoming.sizeChartImageUrl)
          : current.sizeChartImageUrl,
      sizeChartNote:
        typeof incoming.sizeChartNote === 'string'
          ? incoming.sizeChartNote.trim().slice(0, 500)
          : current.sizeChartNote,
      bombBanner: {
        heading: isSafeString(incoming.bombBanner?.heading, 160)
          ? incoming.bombBanner.heading.trim()
          : current.bombBanner.heading,
        description: isSafeString(incoming.bombBanner?.description, 600)
          ? incoming.bombBanner.description.trim()
          : current.bombBanner.description,
        ctaText: isSafeString(incoming.bombBanner?.ctaText, 60)
          ? incoming.bombBanner.ctaText.trim()
          : current.bombBanner.ctaText,
        ctaCategorySlug: isSafeString(incoming.bombBanner?.ctaCategorySlug, 100)
          ? incoming.bombBanner.ctaCategorySlug.trim()
          : current.bombBanner.ctaCategorySlug,
        imageUrl:
          typeof incoming.bombBanner?.imageUrl === 'string'
            ? sanitizeImageUrl(incoming.bombBanner.imageUrl)
            : current.bombBanner.imageUrl,
      },
      collectionsSection: {
        heading: isSafeString(incoming.collectionsSection?.heading, 160)
          ? incoming.collectionsSection.heading.trim()
          : current.collectionsSection.heading,
        subtitle: isSafeString(incoming.collectionsSection?.subtitle, 400)
          ? incoming.collectionsSection.subtitle.trim()
          : current.collectionsSection.subtitle,
      },
      inquiryForm: {
        heading: isSafeString(incoming.inquiryForm?.heading, 160)
          ? incoming.inquiryForm.heading.trim()
          : current.inquiryForm.heading,
        subheading: isSafeString(incoming.inquiryForm?.subheading, 400)
          ? incoming.inquiryForm.subheading.trim()
          : current.inquiryForm.subheading,
        nameLabel: isSafeString(incoming.inquiryForm?.nameLabel, 80)
          ? incoming.inquiryForm.nameLabel.trim()
          : current.inquiryForm.nameLabel,
        emailLabel: isSafeString(incoming.inquiryForm?.emailLabel, 80)
          ? incoming.inquiryForm.emailLabel.trim()
          : current.inquiryForm.emailLabel,
        phoneLabel: isSafeString(incoming.inquiryForm?.phoneLabel, 80)
          ? incoming.inquiryForm.phoneLabel.trim()
          : current.inquiryForm.phoneLabel,
        interestLabel: isSafeString(incoming.inquiryForm?.interestLabel, 80)
          ? incoming.inquiryForm.interestLabel.trim()
          : current.inquiryForm.interestLabel,
        messageLabel: isSafeString(incoming.inquiryForm?.messageLabel, 80)
          ? incoming.inquiryForm.messageLabel.trim()
          : current.inquiryForm.messageLabel,
        submitButtonText: isSafeString(incoming.inquiryForm?.submitButtonText, 60)
          ? incoming.inquiryForm.submitButtonText.trim()
          : current.inquiryForm.submitButtonText,
        confirmationMessage: isSafeString(incoming.inquiryForm?.confirmationMessage, 500)
          ? incoming.inquiryForm.confirmationMessage.trim()
          : current.inquiryForm.confirmationMessage,
        ownerEmail:
          typeof incoming.inquiryForm?.ownerEmail === 'string'
            ? incoming.inquiryForm.ownerEmail.trim().slice(0, 160)
            : current.inquiryForm.ownerEmail,
        ownerWhatsappNumber:
          typeof incoming.inquiryForm?.ownerWhatsappNumber === 'string'
            ? incoming.inquiryForm.ownerWhatsappNumber.trim().slice(0, 28)
            : current.inquiryForm.ownerWhatsappNumber,
      },
      whyKudiPataka: {
        heading: isSafeString(incoming.whyKudiPataka?.heading, 160)
          ? incoming.whyKudiPataka.heading.trim()
          : current.whyKudiPataka.heading,
        subtitle: isSafeString(incoming.whyKudiPataka?.subtitle, 400)
          ? incoming.whyKudiPataka.subtitle.trim()
          : current.whyKudiPataka.subtitle,
        paragraphs: Array.isArray(incoming.whyKudiPataka?.paragraphs)
          ? incoming.whyKudiPataka.paragraphs
              .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
              .map((p) => p.trim().slice(0, 1000))
          : current.whyKudiPataka.paragraphs,
        highlights: Array.isArray(incoming.whyKudiPataka?.highlights)
          ? incoming.whyKudiPataka.highlights
              .filter(
                (h): h is { title: string; body: string } =>
                  Boolean(h && isSafeString(h.title, 100) && isSafeString(h.body, 400))
              )
              .map((h) => ({ title: h.title.trim(), body: h.body.trim() }))
          : current.whyKudiPataka.highlights,
      },
      footer: {
        brandDescription: isSafeString(incoming.footer?.brandDescription, 400)
          ? incoming.footer.brandDescription.trim()
          : current.footer.brandDescription,
        supportEmail: isSafeString(incoming.footer?.supportEmail, 120)
          ? incoming.footer.supportEmail.trim()
          : current.footer.supportEmail,
        supportPhone: isSafeString(incoming.footer?.supportPhone, 60)
          ? incoming.footer.supportPhone.trim()
          : current.footer.supportPhone,
        supportHours: isSafeString(incoming.footer?.supportHours, 120)
          ? incoming.footer.supportHours.trim()
          : current.footer.supportHours,
        instagramHandle: isSafeString(incoming.footer?.instagramHandle, 80)
          ? incoming.footer.instagramHandle.trim()
          : current.footer.instagramHandle,
        instagramUrl:
          typeof incoming.footer?.instagramUrl === 'string' &&
          /^https?:\/\//i.test(incoming.footer.instagramUrl.trim())
            ? incoming.footer.instagramUrl.trim()
            : current.footer.instagramUrl,
        copyrightText: isSafeString(incoming.footer?.copyrightText, 160)
          ? incoming.footer.copyrightText.trim()
          : current.footer.copyrightText,
        shippingPolicy: isSafeString(incoming.footer?.shippingPolicy, 2000)
          ? incoming.footer.shippingPolicy.trim()
          : current.footer.shippingPolicy,
        returnPolicy: isSafeString(incoming.footer?.returnPolicy, 2000)
          ? incoming.footer.returnPolicy.trim()
          : current.footer.returnPolicy,
        privacyPolicy: isSafeString(incoming.footer?.privacyPolicy, 2000)
          ? incoming.footer.privacyPolicy.trim()
          : current.footer.privacyPolicy,
      },
    };

    db.settings = nextSettings;
    writeStoreDb(db);
    res.json(toPublicStoreData(db));
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    try {
      const db = readStoreDb();
      const body = req.body as Partial<Product>;
      if (!isSafeString(body.name, 140)) {
        res.status(400).json({ error: 'Product name is required (max 140 characters).' });
        return;
      }
      const price = Number(body.price);
      if (!Number.isFinite(price) || price < 0 || price > 100000) {
        res.status(400).json({ error: 'Enter a valid product price between 0 and 100000.' });
        return;
      }
      const product: Product = {
        id: `prod_${crypto.randomBytes(5).toString('hex')}`,
        name: body.name.trim(),
        slug: slugify(body.name),
        description: typeof body.description === 'string' ? body.description.trim().slice(0, 1200) : '',
        price: Math.round(price),
        categoryId:
          typeof body.categoryId === 'string' && body.categoryId.trim()
            ? body.categoryId
            : db.categories[0]?.id ?? '',
        colourId:
          typeof body.colourId === 'string' && body.colourId.trim()
            ? body.colourId
            : db.colours[0]?.id ?? '',
        necklineId:
          typeof body.necklineId === 'string' && body.necklineId.trim()
            ? body.necklineId
            : db.necklines[0]?.id ?? '',
        inStock: body.inStock !== false,
        sizes:
          Array.isArray(body.sizes) && body.sizes.length > 0
            ? body.sizes.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            : ['XXS', 'XS', 'S', 'M', 'L', 'XL'],
        imageUrl: sanitizeImageUrl(body.imageUrl),
        fabricNote: typeof body.fabricNote === 'string' ? body.fabricNote.trim().slice(0, 120) : '',
        createdAt: new Date().toISOString(),
      };
      db.products.unshift(product);
      writeStoreDb(db);
      res.json(toPublicStoreData(db));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save product.';
      res.status(500).json({ error: `Could not save product on server: ${msg}` });
    }
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    try {
      const db = readStoreDb();
      const idx = db.products.findIndex((p) => p.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Product not found. It may have been removed or the server reset.' });
        return;
      }
      const existing = db.products[idx];
      const body = req.body as Partial<Product>;
      const nextPrice = body.price !== undefined ? Number(body.price) : existing.price;
      if (!Number.isFinite(nextPrice) || nextPrice < 0 || nextPrice > 100000) {
        res.status(400).json({ error: 'Enter a valid product price between 0 and 100000.' });
        return;
      }
      db.products[idx] = {
        ...existing,
        name: isSafeString(body.name, 140) ? body.name.trim() : existing.name,
        slug: isSafeString(body.name, 140) ? slugify(body.name) : existing.slug,
        description:
          typeof body.description === 'string'
            ? body.description.trim().slice(0, 1200)
            : existing.description,
        price: Math.round(nextPrice),
        categoryId: typeof body.categoryId === 'string' ? body.categoryId : existing.categoryId,
        colourId: typeof body.colourId === 'string' ? body.colourId : existing.colourId,
        necklineId: typeof body.necklineId === 'string' ? body.necklineId : existing.necklineId,
        inStock: typeof body.inStock === 'boolean' ? body.inStock : existing.inStock,
        sizes:
          Array.isArray(body.sizes) && body.sizes.length > 0
            ? body.sizes.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            : existing.sizes,
        imageUrl:
          typeof body.imageUrl === 'string' ? sanitizeImageUrl(body.imageUrl) : existing.imageUrl,
        fabricNote:
          typeof body.fabricNote === 'string'
            ? body.fabricNote.trim().slice(0, 120)
            : existing.fabricNote,
      };
      writeStoreDb(db);
      res.json(toPublicStoreData(db));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update product.';
      res.status(500).json({ error: `Could not update product on server: ${msg}` });
    }
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    try {
      const db = readStoreDb();
      db.products = db.products.filter((p) => p.id !== req.params.id);
      writeStoreDb(db);
      res.json(toPublicStoreData(db));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete product.';
      res.status(500).json({ error: `Could not delete product on server: ${msg}` });
    }
  });

  app.post('/api/admin/categories', requireAdmin, (req, res) => {
    const db = readStoreDb();
    const body = req.body as Partial<Category>;
    if (!isSafeString(body.name, 80)) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const category: Category = {
      id: `cat_${crypto.randomBytes(4).toString('hex')}`,
      name: body.name.trim(),
      slug: slugify(body.name),
      description: typeof body.description === 'string' ? body.description.trim().slice(0, 240) : '',
      imageUrl: sanitizeImageUrl(body.imageUrl),
      order: db.categories.length + 1,
    };
    db.categories.push(category);
    writeStoreDb(db);
    res.json(toPublicStoreData(db));
  });

  app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
    const db = readStoreDb();
    const idx = db.categories.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    const existing = db.categories[idx];
    const body = req.body as Partial<Category>;
    db.categories[idx] = {
      ...existing,
      name: isSafeString(body.name, 80) ? body.name.trim() : existing.name,
      slug: isSafeString(body.name, 80) ? slugify(body.name) : existing.slug,
      description:
        typeof body.description === 'string'
          ? body.description.trim().slice(0, 240)
          : existing.description,
      imageUrl:
        typeof body.imageUrl === 'string' ? sanitizeImageUrl(body.imageUrl) : existing.imageUrl,
      order: typeof body.order === 'number' ? body.order : existing.order,
    };
    writeStoreDb(db);
    res.json(toPublicStoreData(db));
  });

  app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
    const db = readStoreDb();
    db.categories = db.categories.filter((c) => c.id !== req.params.id);
    writeStoreDb(db);
    res.json(toPublicStoreData(db));
  });

  app.put('/api/admin/filters', requireAdmin, (req, res) => {
    const db = readStoreDb();
    const incomingColours = req.body?.colours;
    const incomingNecklines = req.body?.necklines;

    if (Array.isArray(incomingColours)) {
      db.colours = incomingColours
        .filter(
          (c): c is ColourOption =>
            Boolean(
              c &&
                isSafeString(c.name, 60) &&
                typeof c.hex === 'string' &&
                /^#[0-9a-fA-F]{6}$/.test(c.hex.trim())
            )
        )
        .map((c) => ({
          id: isSafeString(c.id, 60) ? c.id.trim() : `col_${crypto.randomBytes(4).toString('hex')}`,
          name: c.name.trim(),
          hex: c.hex.trim().toUpperCase(),
        }));
    }

    if (Array.isArray(incomingNecklines)) {
      db.necklines = incomingNecklines
        .filter((n): n is NecklineOption => Boolean(n && isSafeString(n.name, 80)))
        .map((n) => ({
          id: isSafeString(n.id, 60) ? n.id.trim() : `neck_${crypto.randomBytes(4).toString('hex')}`,
          name: n.name.trim(),
        }));
    }

    writeStoreDb(db);
    res.json(toPublicStoreData(db));
  });

  app.post('/api/inquiries', async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const productInterest =
      typeof req.body?.productInterest === 'string' ? req.body.productInterest.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (!name || name.length > 120) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!phone || phone.length < 7 || phone.length > 24) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }
    if (!message || message.length > 2000) {
      res.status(400).json({ error: 'Please share a brief message.' });
      return;
    }

    const db = readStoreDb();
    const inquiry: CustomerInquiry = {
      id: `inq_${crypto.randomBytes(5).toString('hex')}`,
      name,
      email,
      phone,
      productInterest: productInterest.slice(0, 140) || 'General Inquiry',
      message,
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    db.inquiries.unshift(inquiry);
    writeStoreDb(db);

    const ownerEmail =
      db.settings.inquiryForm.ownerEmail?.trim() ||
      '';
    const ownerWhatsapp =
      db.settings.inquiryForm.ownerWhatsappNumber?.trim() ||
      '';

    const emailSent = ownerEmail ? await trySendInquiryEmail(ownerEmail, inquiry) : false;

    const notifyText = `Hi Kudi Pataka! I just submitted an inquiry:\nName: ${inquiry.name}\nEmail: ${inquiry.email}\nPhone: ${inquiry.phone}\nInterest: ${inquiry.productInterest}\nMessage: ${inquiry.message}`;
    const whatsappNotifyUrl = ownerWhatsapp
      ? buildWhatsAppUrl(ownerWhatsapp, notifyText)
      : null;

    const mailtoUrl =
      ownerEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)
        ? `mailto:${encodeURIComponent(ownerEmail)}?subject=${encodeURIComponent(
            `Kudi Pataka Inquiry — ${inquiry.productInterest}`
          )}&body=${encodeURIComponent(notifyText)}`
        : null;

    res.status(201).json({
      id: inquiry.id,
      message: db.settings.inquiryForm.confirmationMessage,
      emailSent,
      whatsappNotifyUrl,
      mailtoUrl,
      ownerEmailConfigured: Boolean(ownerEmail),
      ownerWhatsappConfigured: Boolean(whatsappNotifyUrl),
    });
  });

  app.post('/api/assistant', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'The AI assistant needs GEMINI_API_KEY configured in Settings > Secrets.',
      });
      return;
    }

    const rawMessages = req.body?.messages;
    if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
      res.status(400).json({ error: 'Please send a message to start chatting.' });
      return;
    }

    const history = rawMessages
      .slice(-12)
      .filter(
        (m): m is { role: 'user' | 'assistant'; text: string } =>
          Boolean(
            m &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.text === 'string' &&
              m.text.trim().length > 0
          )
      )
      .map((m) => ({
        role: m.role,
        text: m.text.trim().slice(0, 1000),
      }));

    if (history.length === 0 || history[history.length - 1].role !== 'user') {
      res.status(400).json({ error: 'Last message must be from the customer.' });
      return;
    }

    const db = readStoreDb();
    const catMap = new Map(db.categories.map((c) => [c.id, c.name]));
    const colMap = new Map(db.colours.map((c) => [c.id, c.name]));
    const neckMap = new Map(db.necklines.map((n) => [n.id, n.name]));

    const catalogLines = db.products.map((p) => {
      const cat = catMap.get(p.categoryId) || 'Collection';
      const col = colMap.get(p.colourId) || 'Signature';
      const neck = neckMap.get(p.necklineId) || 'Tailored';
      const stock = p.inStock ? 'In stock' : 'Currently sold out';
      return `- ${p.name} (₹${p.price}, ${cat}, ${col}, ${neck}, Sizes: ${p.sizes.join('/')}, ${stock}, Fabric: ${p.fabricNote || 'Cotton'}). ${p.description}`;
    });

    const storeContext = [
      `Brand: Kudi Pataka — modern, minimal, feminine Indian fashion targeting Gen Z girls.`,
      `Announcement: ${db.settings.marqueeText}`,
      `Signature Bomb Piece: ${db.settings.bombBanner.heading} — ${db.settings.bombBanner.description}`,
      `Categories: ${db.categories.map((c) => c.name).join(', ')}`,
      `Products:\n${catalogLines.join('\n')}`,
      `Support Email: ${db.settings.inquiryForm.ownerEmail || db.settings.footer.supportEmail}`,
      `Support Hours: ${db.settings.footer.supportHours}`,
      `Shipping Policy: ${db.settings.footer.shippingPolicy}`,
      `Return Policy: ${db.settings.footer.returnPolicy}`,
    ].join('\n\n');

    const transcript = history
      .map((m) => `${m.role === 'user' ? 'Customer' : 'Kudi Pataka Assistant'}: ${m.text}`)
      .join('\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction: `You are Kudi Pataka's warm, concise WhatsApp customer care & styling AI agent.
Answer using ONLY the live store catalog and policies below. Never invent discounts, promo codes, fake order tracking statuses, or unstocked products.
Keep replies friendly, clear, and concise (2–4 short sentences or a brief bullet list, WhatsApp-friendly formatting).
For custom sizing, bulk orders, payment confirmations, or order tracking, politely invite the customer to submit the Inquiry Form on the page or tap "Chat on WhatsApp" to connect directly with our team.

LIVE STORE CONTEXT:
${storeContext}`,
        input: `${transcript}\n\nReply as Kudi Pataka Assistant to the customer's latest message:`,
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'The assistant did not return a reply. Please try again.' });
        return;
      }

      res.json({ reply });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Assistant request failed.';
      const status =
        msg.includes('403') || msg.includes('PERMISSION_DENIED')
          ? 403
          : msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')
            ? 429
            : 502;
      res.status(status).json({ error: msg });
    }
  });

  app.get('/api/admin/inquiries', requireAdmin, (_req, res) => {
    const db = readStoreDb();
    res.json({ inquiries: db.inquiries });
  });

  app.patch('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
    const db = readStoreDb();
    const idx = db.inquiries.findIndex((i) => i.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    const status = req.body?.status;
    if (status === 'new' || status === 'replied' || status === 'archived') {
      db.inquiries[idx].status = status;
      writeStoreDb(db);
    }
    res.json({ inquiries: db.inquiries });
  });

  app.delete('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
    const db = readStoreDb();
    db.inquiries = db.inquiries.filter((i) => i.id !== req.params.id);
    writeStoreDb(db);
    res.json({ inquiries: db.inquiries });
  });

  app.get('/api/admin/backup', requireAdmin, (_req, res) => {
    const db = readStoreDb();
    const uploads: Record<string, string> = {};
    const referencedUrls = new Set<string>();
    const addRef = (url: string | undefined) => {
      const safe = sanitizeImageUrl(url);
      if (safe) referencedUrls.add(safe.slice('/uploads/'.length));
    };
    addRef(db.settings.logoUrl);
    addRef(db.settings.footerLogoUrl);
    addRef(db.settings.sizeChartImageUrl);
    addRef(db.settings.bombBanner.imageUrl);
    db.categories.forEach((c) => addRef(c.imageUrl));
    db.products.forEach((p) => addRef(p.imageUrl));

    for (const filename of referencedUrls) {
      const fileData = getUploadedFileIfExists(`/uploads/${filename}`);
      if (fileData) {
        uploads[filename] = `data:${fileData.mimeType};base64,${fileData.base64}`;
      }
    }

    res.json({
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: db.settings,
      categories: db.categories,
      products: db.products,
      colours: db.colours,
      necklines: db.necklines,
      inquiries: db.inquiries,
      uploads,
    });
  });

  app.post(
    '/api/admin/restore',
    requireAdmin,
    express.json({ limit: '50mb' }),
    (req, res) => {
      const body = req.body as Record<string, unknown>;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid backup file.' });
        return;
      }

      ensureStorageDirs();
      const rawUploads = body.uploads;
      let restoredImages = 0;
      if (rawUploads && typeof rawUploads === 'object' && !Array.isArray(rawUploads)) {
        for (const [filename, dataUrl] of Object.entries(rawUploads as Record<string, unknown>)) {
          if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(filename)) continue;
          if (typeof dataUrl !== 'string') continue;
          const parsed = parseDataImage(dataUrl);
          if (!parsed) continue;
          const resolved = path.resolve(UPLOADS_DIR, filename);
          if (!resolved.startsWith(UPLOADS_DIR + path.sep)) continue;
          fs.writeFileSync(resolved, parsed.buffer);
          restoredImages += 1;
        }
      }

      const db = readStoreDb();
      if (body.settings && typeof body.settings === 'object' && !Array.isArray(body.settings)) {
        const s = body.settings as Partial<StoreSettings>;
        db.settings = {
          ...db.settings,
          ...s,
          logoUrl: typeof s.logoUrl === 'string' ? sanitizeImageUrl(s.logoUrl) : db.settings.logoUrl,
          footerLogoUrl:
            typeof s.footerLogoUrl === 'string'
              ? sanitizeImageUrl(s.footerLogoUrl)
              : db.settings.footerLogoUrl,
          sizeChartImageUrl:
            typeof s.sizeChartImageUrl === 'string'
              ? sanitizeImageUrl(s.sizeChartImageUrl)
              : db.settings.sizeChartImageUrl,
          bombBanner: {
            ...db.settings.bombBanner,
            ...(s.bombBanner ?? {}),
            imageUrl:
              typeof s.bombBanner?.imageUrl === 'string'
                ? sanitizeImageUrl(s.bombBanner.imageUrl)
                : db.settings.bombBanner.imageUrl,
          },
          collectionsSection: {
            ...db.settings.collectionsSection,
            ...(s.collectionsSection ?? {}),
          },
          inquiryForm: {
            ...db.settings.inquiryForm,
            ...(s.inquiryForm ?? {}),
          },
          whyKudiPataka: {
            ...db.settings.whyKudiPataka,
            ...(s.whyKudiPataka ?? {}),
          },
          footer: {
            ...db.settings.footer,
            ...(s.footer ?? {}),
          },
        };
      }

      if (Array.isArray(body.categories)) {
        db.categories = (body.categories as Category[])
          .filter((c) => c && isSafeString(c.id, 80) && isSafeString(c.name, 80))
          .map((c, idx) => ({
            id: c.id.trim(),
            name: c.name.trim(),
            slug: isSafeString(c.slug, 100) ? c.slug.trim() : slugify(c.name),
            description: typeof c.description === 'string' ? c.description.trim().slice(0, 240) : '',
            imageUrl: sanitizeImageUrl(c.imageUrl),
            order: typeof c.order === 'number' ? c.order : idx + 1,
          }));
      }

      if (Array.isArray(body.colours)) {
        db.colours = (body.colours as ColourOption[])
          .filter(
            (c) =>
              c &&
              isSafeString(c.id, 60) &&
              isSafeString(c.name, 60) &&
              typeof c.hex === 'string' &&
              /^#[0-9a-fA-F]{6}$/.test(c.hex.trim())
          )
          .map((c) => ({
            id: c.id.trim(),
            name: c.name.trim(),
            hex: c.hex.trim().toUpperCase(),
          }));
      }

      if (Array.isArray(body.necklines)) {
        db.necklines = (body.necklines as NecklineOption[])
          .filter((n) => n && isSafeString(n.id, 60) && isSafeString(n.name, 80))
          .map((n) => ({ id: n.id.trim(), name: n.name.trim() }));
      }

      if (Array.isArray(body.products)) {
        db.products = (body.products as Product[])
          .filter((p) => p && isSafeString(p.id, 80) && isSafeString(p.name, 140))
          .map((p) => ({
            id: p.id.trim(),
            name: p.name.trim(),
            slug: isSafeString(p.slug, 160) ? p.slug.trim() : slugify(p.name),
            description: typeof p.description === 'string' ? p.description.trim().slice(0, 1200) : '',
            price: Number.isFinite(Number(p.price)) ? Math.max(0, Math.round(Number(p.price))) : 0,
            categoryId: typeof p.categoryId === 'string' ? p.categoryId : '',
            colourId: typeof p.colourId === 'string' ? p.colourId : '',
            necklineId: typeof p.necklineId === 'string' ? p.necklineId : '',
            inStock: p.inStock !== false,
            sizes:
              Array.isArray(p.sizes) && p.sizes.length > 0
                ? p.sizes.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
                : ['XXS', 'XS', 'S', 'M', 'L', 'XL'],
            imageUrl: sanitizeImageUrl(p.imageUrl),
            fabricNote: typeof p.fabricNote === 'string' ? p.fabricNote.trim().slice(0, 120) : '',
            createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
          }));
      }

      if (Array.isArray(body.inquiries)) {
        db.inquiries = (body.inquiries as CustomerInquiry[]).filter(
          (i) => i && isSafeString(i.id, 80) && isSafeString(i.name, 120)
        );
      }

      writeStoreDb(db);
      res.json({
        store: toPublicStoreData(db),
        inquiries: db.inquiries,
        restoredImages,
      });
    }
  );

  app.post('/api/try-on', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Please configure GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const customerDataUrl =
      typeof req.body?.customerPhotoDataUrl === 'string' ? req.body.customerPhotoDataUrl : '';
    const productId = typeof req.body?.productId === 'string' ? req.body.productId : '';

    const parsedCustomerPhoto = parseDataImage(customerDataUrl);
    if (!parsedCustomerPhoto) {
      res.status(400).json({
        error: 'Please upload a valid JPG, PNG, or WEBP photograph (under 8 MB).',
      });
      return;
    }

    const db = readStoreDb();
    const product = db.products.find((p) => p.id === productId);
    if (!product) {
      res.status(404).json({ error: 'Selected kurti style was not found.' });
      return;
    }

    const category = db.categories.find((c) => c.id === product.categoryId);
    const colour = db.colours.find((c) => c.id === product.colourId);
    const neckline = db.necklines.find((n) => n.id === product.necklineId);
    const uploadedGarment = getUploadedFileIfExists(product.imageUrl);

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const promptParts: Array<
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'text'; text: string }
      > = [
        {
          type: 'image',
          mime_type: parsedCustomerPhoto.mimeType,
          data: parsedCustomerPhoto.base64,
        },
      ];

      if (uploadedGarment) {
        promptParts.push({
          type: 'image',
          mime_type: uploadedGarment.mimeType,
          data: uploadedGarment.base64,
        });
      }

      promptParts.push({
        type: 'text',
        text: `Analyze Image 1 (the customer photograph)${
          uploadedGarment ? ' alongside Image 2 (the Kudi Pataka garment photograph)' : ''
        } for an authentic Indian fashion virtual try-on preview and styling consultation.

Selected Kudi Pataka Piece:
- Name: ${product.name}
- Category: ${category?.name ?? 'Kurti'}
- Colour: ${colour?.name ?? 'Signature Hue'} (${colour?.hex ?? '#FF005F'})
- Neckline: ${neckline?.name ?? 'Tailored Neckline'}
- Fabric: ${product.fabricNote || 'Breathable Cotton'}
- Description: ${product.description}

Return precise normalized garment overlay placement coordinates (between 0.0 and 1.0 relative to Image 1 dimensions) for aligning the garment onto the person's torso in Image 1, plus personalized fit notes, colour harmony analysis, and 4 specific outfit-pairing suggestions (e.g., Bottoms, Earrings/Jhumkas, Footwear, Bag or Hair Styling) tailored to this customer's look and the selected kurti.`,
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: promptParts,
        system_instruction:
          'You are the senior Indian fashion stylist for Kudi Pataka, a modern Gen-Z Indian womenswear label. Provide warm, specific, realistic fit guidance and outfit pairings grounded in the customer photo and garment details.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              fitNotes: { type: 'string' },
              colorHarmony: { type: 'string' },
              garmentPlacement: {
                type: 'object',
                properties: {
                  centerX: { type: 'number' },
                  shoulderY: { type: 'number' },
                  torsoWidthRatio: { type: 'number' },
                  hemY: { type: 'number' },
                  angleDeg: { type: 'number' },
                },
                required: ['centerX', 'shoulderY', 'torsoWidthRatio', 'hemY', 'angleDeg'],
              },
              pairingSuggestions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    category: { type: 'string' },
                    item: { type: 'string' },
                    reason: { type: 'string' },
                  },
                  required: ['category', 'item', 'reason'],
                },
              },
            },
            required: [
              'summary',
              'fitNotes',
              'colorHarmony',
              'garmentPlacement',
              'pairingSuggestions',
            ],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'The AI try-on service did not return a styling analysis.' });
        return;
      }

      const parsed = JSON.parse(rawJson) as {
        summary: string;
        fitNotes: string;
        colorHarmony: string;
        garmentPlacement: {
          centerX: number;
          shoulderY: number;
          torsoWidthRatio: number;
          hemY: number;
          angleDeg: number;
        };
        pairingSuggestions: Array<{ category: string; item: string; reason: string }>;
      };

      res.json({
        ...parsed,
        hasProductImage: Boolean(uploadedGarment),
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Virtual try-on request failed.';
      const status =
        msg.includes('403') || msg.includes('PERMISSION_DENIED')
          ? 403
          : msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')
            ? 429
            : 502;
      res.status(status).json({ error: msg });
    }
  });

  app.use(
    (
      err: { status?: number; type?: string; message?: string },
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (res.headersSent) {
        next(err);
        return;
      }
      if (req.path.startsWith('/api/')) {
        if (err?.type === 'entity.too.large') {
          res.status(413).json({
            error: 'Image or request payload is too large. Please upload a smaller image.',
          });
          return;
        }
        res.status(err?.status || 500).json({
          error: err?.message || 'Unexpected server error.',
        });
        return;
      }
      next(err);
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kudi Pataka server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
