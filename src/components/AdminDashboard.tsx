import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Lock,
  LogOut,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  Category,
  ColourOption,
  CustomerInquiry,
  NecklineOption,
  Product,
  StorePublicData,
  StoreSettings,
} from '../types';
import { ImageFrame } from './ImageFrame';

export type AdminTab =
  | 'inquiries'
  | 'products'
  | 'categories'
  | 'filters'
  | 'homepage'
  | 'sizeChart'
  | 'formFooter';

interface AdminDashboardProps {
  store: StorePublicData;
  initialTab?: AdminTab;
  onStoreUpdated: (nextStore: StorePublicData) => void;
  onExitAdmin: () => void;
}

interface AdminAuthStatus {
  envControlled: boolean;
  needsClaim: boolean;
  authenticated: boolean;
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read selected file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const rawDataUrl = await fileToDataUrl(file);
  // Keep small PNG/WEBP/JPG files as-is to preserve crispness and transparency
  if (file.size <= 1.5 * 1024 * 1024 && /^image\/(png|webp|jpeg|jpg)$/i.test(file.type)) {
    return rawDataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      let compressed = canvas.toDataURL(outputMime, outputMime === 'image/jpeg' ? 0.85 : undefined);
      if (compressed.length > 4 * 1024 * 1024 && outputMime === 'image/png') {
        compressed = canvas.toDataURL('image/webp', 0.85);
      }
      resolve(compressed);
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

async function readJsonSafe<T>(res: Response): Promise<T & { error?: string }> {
  const text = await res.text();
  if (!text) return {} as T & { error?: string };
  try {
    return JSON.parse(text) as T & { error?: string };
  } catch {
    return {
      error: res.ok
        ? 'Unexpected response from server.'
        : `Server error (${res.status}). Please try again.`,
    } as T & { error?: string };
  }
}

const ALL_PRODUCT_SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL'];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  store,
  initialTab = 'products',
  onStoreUpdated,
  onExitAdmin,
}) => {
  const [adminToken, setAdminToken] = useState<string>(() => {
    try {
      return sessionStorage.getItem('kp_admin_token') || '';
    } catch {
      return '';
    }
  });
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [inquiries, setInquiries] = useState<CustomerInquiry[]>([]);
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(store.settings);
  const settingsDraftRef = useRef<StoreSettings>(store.settings);
  const productFormRef = useRef<HTMLFormElement>(null);
  const [coloursDraft, setColoursDraft] = useState<ColourOption[]>(store.colours);
  const [necklinesDraft, setNecklinesDraft] = useState<NecklineOption[]>(store.necklines);

  const [newColourName, setNewColourName] = useState('');
  const [newColourHex, setNewColourHex] = useState('#FF005F');
  const [newNecklineName, setNewNecklineName] = useState('');

  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);

  const persistToken = useCallback((token: string) => {
    setAdminToken(token);
    try {
      if (token) {
        sessionStorage.setItem('kp_admin_token', token);
      } else {
        sessionStorage.removeItem('kp_admin_token');
      }
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  useEffect(() => {
    settingsDraftRef.current = settingsDraft;
  }, [settingsDraft]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setSettingsDraft(store.settings);
    settingsDraftRef.current = store.settings;
    setColoursDraft(store.colours);
    setNecklinesDraft(store.necklines);
  }, [store]);

  const fetchAuthStatus = useCallback(
    async (token?: string) => {
      const res = await fetch('/api/admin/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const data = (await res.json()) as AdminAuthStatus;
      if (token && !data.authenticated) {
        persistToken('');
      }
      setAuthStatus(data);
      return data;
    },
    [persistToken]
  );

  const fetchInquiries = useCallback(async (token: string) => {
    const res = await fetch('/api/admin/inquiries', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = (await res.json()) as { inquiries: CustomerInquiry[] };
      setInquiries(data.inquiries);
    }
  }, []);

  useEffect(() => {
    void fetchAuthStatus(adminToken || undefined);
  }, [fetchAuthStatus, adminToken]);

  useEffect(() => {
    if (adminToken && authStatus?.authenticated) {
      void fetchInquiries(adminToken);
    }
  }, [adminToken, authStatus?.authenticated, fetchInquiries]);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passwordInput.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Could not set admin password.');
      }
      persistToken(data.token);
      setPasswordInput('');
      setConfirmPasswordInput('');
      await fetchAuthStatus(data.token);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Claim failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Incorrect password.');
      }
      persistToken(data.token);
      setPasswordInput('');
      await fetchAuthStatus(data.token);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUnauthorized = (res: Response) => {
    if (res.status === 401) {
      persistToken('');
      setAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : prev));
      setAuthError('Your admin session expired. Please sign in again to save changes.');
      return true;
    }
    return false;
  };

  const uploadImageFile = async (file: File): Promise<string> => {
    setError('');
    setUploadingImage(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ dataUrl }),
      });
      if (handleUnauthorized(res)) {
        throw new Error('Admin session expired. Please sign in again.');
      }
      const data = await readJsonSafe<{ url?: string }>(res);
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Image upload failed.');
      }
      return data.url;
    } finally {
      setUploadingImage(false);
    }
  };

  const showSavedNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const saveSettings = async (nextSettings: StoreSettings, msg = 'Storefront settings saved.') => {
    setSaving(true);
    setError('');
    settingsDraftRef.current = nextSettings;
    setSettingsDraft(nextSettings);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(nextSettings),
      });
      if (handleUnauthorized(res)) return;
      const data = await readJsonSafe<StorePublicData>(res);
      if (!res.ok) throw new Error(data.error || 'Could not save settings.');
      onStoreUpdated(data);
      showSavedNotice(msg);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const patchProductImage = async (productId: string, imageUrl: string, msg: string) => {
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ imageUrl }),
      });
      if (handleUnauthorized(res)) return;
      const data = await readJsonSafe<StorePublicData>(res);
      if (!res.ok) throw new Error(data.error || 'Could not save product photo.');
      onStoreUpdated(data);
      setEditingProduct((prev) => (prev && prev.id === productId ? { ...prev, imageUrl } : prev));
      showSavedNotice(msg);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save product photo.');
    } finally {
      setSaving(false);
    }
  };

  const patchCategoryImage = async (categoryId: string, imageUrl: string, msg: string) => {
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/categories/${categoryId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ imageUrl }),
      });
      if (handleUnauthorized(res)) return;
      const data = await readJsonSafe<StorePublicData>(res);
      if (!res.ok) throw new Error(data.error || 'Could not save category photo.');
      onStoreUpdated(data);
      setEditingCategory((prev) => (prev && prev.id === categoryId ? { ...prev, imageUrl } : prev));
      showSavedNotice(msg);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save category photo.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportBackup = async () => {
    setError('');
    try {
      const res = await fetch('/api/admin/backup', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) throw new Error('Could not export backup.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kudi-pataka-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showSavedNotice('Backup downloaded with all your uploaded photos and settings.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Backup export failed.');
    }
  };

  const handleImportBackup = async (file: File) => {
    setSaving(true);
    setError('');
    try {
      const text = await file.text();
      const payload = JSON.parse(text) as Record<string, unknown>;
      const res = await fetch('/api/admin/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        store?: StorePublicData;
        inquiries?: CustomerInquiry[];
        restoredImages?: number;
        error?: string;
      };
      if (!res.ok || !data.store) {
        throw new Error(data.error || 'Could not restore backup file.');
      }
      onStoreUpdated(data.store);
      if (data.inquiries) setInquiries(data.inquiries);
      showSavedNotice(`Backup restored (${data.restoredImages ?? 0} images recovered).`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Invalid backup file.');
    } finally {
      setSaving(false);
    }
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const trimmedName = (editingProduct.name || '').trim();
    if (!trimmedName) {
      setError('Please enter a product name.');
      return;
    }
    const numericPrice = Number(editingProduct.price);
    if (!Number.isFinite(numericPrice) || numericPrice < 0 || numericPrice > 100000) {
      setError('Please enter a valid price between 0 and 100000.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const isNew = !editingProduct.id;
      const endpoint = isNew
        ? '/api/admin/products'
        : `/api/admin/products/${editingProduct.id}`;
      const payload = {
        ...editingProduct,
        name: trimmedName,
        price: Math.round(numericPrice),
        sizes:
          Array.isArray(editingProduct.sizes) && editingProduct.sizes.length > 0
            ? editingProduct.sizes
            : ALL_PRODUCT_SIZES,
      };
      const res = await fetch(endpoint, {
        method: isNew ? 'POST' : 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (handleUnauthorized(res)) return;
      const data = await readJsonSafe<StorePublicData>(res);
      if (!res.ok) throw new Error(data.error || 'Could not save product.');
      onStoreUpdated(data);
      setEditingProduct(null);
      showSavedNotice(isNew ? 'Product added to catalog.' : 'Product updated.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async (id: string) => {
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (handleUnauthorized(res)) return;
      const data = await readJsonSafe<StorePublicData>(res);
      if (!res.ok) throw new Error(data.error || 'Could not remove product.');
      onStoreUpdated(data);
      showSavedNotice('Product removed.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setSaving(false);
    }
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    setSaving(true);
    setError('');
    try {
      const isNew = !editingCategory.id;
      const endpoint = isNew
        ? '/api/admin/categories'
        : `/api/admin/categories/${editingCategory.id}`;
      const res = await fetch(endpoint, {
        method: isNew ? 'POST' : 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(editingCategory),
      });
      if (handleUnauthorized(res)) return;
      const data = await readJsonSafe<StorePublicData>(res);
      if (!res.ok) throw new Error(data.error || 'Could not save category.');
      onStoreUpdated(data);
      setEditingCategory(null);
      showSavedNotice(isNew ? 'Category added.' : 'Category updated.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  const deleteCategory = async (id: string) => {
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/categories/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (handleUnauthorized(res)) return;
      const data = await readJsonSafe<StorePublicData>(res);
      if (!res.ok) throw new Error(data.error || 'Could not delete category.');
      onStoreUpdated(data);
      showSavedNotice('Category removed.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete category.');
    } finally {
      setSaving(false);
    }
  };

  const saveFilters = async (nextColours: ColourOption[], nextNecklines: NecklineOption[]) => {
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/admin/filters', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ colours: nextColours, necklines: nextNecklines }),
      });
      if (handleUnauthorized(res)) return;
      const data = await readJsonSafe<StorePublicData>(res);
      if (!res.ok) throw new Error(data.error || 'Could not update filters.');
      onStoreUpdated(data);
      showSavedNotice('Colours and necklines updated.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update filters.');
    } finally {
      setSaving(false);
    }
  };

  const updateInquiryStatus = async (id: string, status: CustomerInquiry['status']) => {
    const res = await fetch(`/api/admin/inquiries/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      const data = (await res.json()) as { inquiries: CustomerInquiry[] };
      setInquiries(data.inquiries);
    }
  };

  const deleteInquiry = async (id: string) => {
    const res = await fetch(`/api/admin/inquiries/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      const data = (await res.json()) as { inquiries: CustomerInquiry[] };
      setInquiries(data.inquiries);
    }
  };

  if (!authStatus || !authStatus.authenticated) {
    return (
      <section className="w-full py-16 bg-[#FFFBF7] min-h-[70vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white border border-[#EDE3D8] rounded-2xl p-8 shadow-sm space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FFE8DF] text-[#FF005F] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-[#1C1917]">
                {authStatus?.needsClaim ? 'Set Up Store Admin' : 'Kudi Pataka Admin'}
              </h1>
              <p className="text-xs text-[#57534E]">
                {authStatus?.needsClaim
                  ? 'Create your store owner password to unlock catalog and banner editing.'
                  : 'Enter your admin password to manage products, banners, and inquiries.'}
              </p>
            </div>
          </div>

          {authError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FFF1F3] border border-[#FF005F]/30 text-xs text-[#B80045]"
            >
              {authError}
            </div>
          )}

          {authStatus?.needsClaim ? (
            <form onSubmit={handleClaim} className="space-y-4">
              <div>
                <label htmlFor="claim-pw" className="block text-xs font-medium text-[#1C1917] mb-1">
                  Create Admin Password (min 6 characters)
                </label>
                <input
                  id="claim-pw"
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="claim-pw-2" className="block text-xs font-medium text-[#1C1917] mb-1">
                  Confirm Admin Password
                </label>
                <input
                  id="claim-pw-2"
                  type="password"
                  required
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                />
              </div>
              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3 rounded-md bg-[#FF005F] text-white text-sm font-semibold hover:bg-[#D90051] disabled:opacity-60 cursor-pointer"
              >
                {authLoading ? 'Setting Up...' : 'Claim Admin Access'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-pw" className="block text-xs font-medium text-[#1C1917] mb-1">
                  Admin Password
                </label>
                <input
                  id="login-pw"
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                />
              </div>
              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3 rounded-md bg-[#FF005F] text-white text-sm font-semibold hover:bg-[#D90051] disabled:opacity-60 cursor-pointer"
              >
                {authLoading ? 'Signing In...' : 'Sign In to Dashboard'}
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full text-center text-xs text-[#57534E] hover:text-[#1C1917] cursor-pointer"
          >
            Return to Storefront
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full py-10 bg-[#FFFBF7] min-h-[80vh]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Top Admin Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EDE3D8] pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#FF005F]">
              Store Management
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              Kudi Pataka Admin Dashboard
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleExportBackup()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium bg-white border border-[#E2D6C8] rounded-md hover:border-[#1E4D3B] text-[#1E4D3B] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export Backup</span>
            </button>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium bg-white border border-[#E2D6C8] rounded-md hover:border-[#FF005F] cursor-pointer">
              <Upload className="w-4 h-4 text-[#FF005F]" />
              <span>Restore Backup</span>
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  await handleImportBackup(file);
                }}
              />
            </label>
            <button
              type="button"
              onClick={onExitAdmin}
              className="px-4 py-2 text-xs sm:text-sm font-medium bg-white border border-[#E2D6C8] rounded-md hover:border-[#FF005F] cursor-pointer"
            >
              View Live Store
            </button>
            <button
              type="button"
              onClick={() => persistToken('')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#57534E] hover:text-[#FF005F] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Persistence Notice */}
        <div className="p-3.5 rounded-lg bg-[#FAF2EA] border border-[#E2D6C8] text-xs text-[#44403C] leading-relaxed">
          All uploaded images now <span className="font-semibold text-[#1C1917]">auto-save immediately</span> when selected, so refreshing will keep them. Because this app currently saves files to temporary server storage (no cloud database connected yet), click <span className="font-semibold text-[#1E4D3B]">Export Backup</span> after uploading photos so you can restore everything anytime if the server restarts.
        </div>

        {/* Status Alerts */}
        {notice && (
          <div className="p-3.5 rounded-lg bg-[#1E4D3B]/10 border border-[#1E4D3B]/30 text-sm text-[#1E4D3B] flex items-center gap-2">
            <Check className="w-4 h-4" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-lg bg-[#FFF1F3] border border-[#FF005F]/30 text-sm text-[#B80045]">
            {error}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'products', label: `Products (${store.products.length})` },
            { id: 'categories', label: `Categories (${store.categories.length})` },
            { id: 'homepage', label: 'Logo, Marquee & Banners' },
            { id: 'sizeChart', label: 'Size Chart' },
            { id: 'filters', label: 'Colours & Necklines' },
            { id: 'formFooter', label: 'Inquiry Form & Footer' },
            { id: 'inquiries', label: `Inquiries (${inquiries.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as AdminTab)}
              className={`px-4 py-2.5 text-xs sm:text-sm font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#FF005F] text-white'
                  : 'bg-white border border-[#EDE3D8] text-[#44403C] hover:border-[#FF005F]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: PRODUCTS */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#1C1917]">Catalog Products</h2>
              <button
                type="button"
                onClick={() =>
                  setEditingProduct({
                    name: '',
                    description: '',
                    price: 1299,
                    categoryId: store.categories[0]?.id || '',
                    colourId: store.colours[0]?.id || '',
                    necklineId: store.necklines[0]?.id || '',
                    inStock: true,
                    sizes: ['XXS', 'XS', 'S', 'M', 'L', 'XL'],
                    imageUrl: '',
                    fabricNote: '100% Cotton',
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#1E4D3B] text-white text-xs sm:text-sm font-medium hover:bg-[#163A2C] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </div>

            {editingProduct && (
              <form
                ref={productFormRef}
                onSubmit={saveProduct}
                className="bg-white border border-[#EDE3D8] rounded-2xl p-6 space-y-5 scroll-mt-24"
              >
                <h3 className="text-base font-semibold text-[#1C1917]">
                  {editingProduct.id ? 'Edit Product' : 'New Product'}
                </h3>
                {error && (
                  <div className="p-3 rounded-lg bg-[#FFF1F3] border border-[#FF005F]/30 text-xs sm:text-sm text-[#B80045]">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  <div className="md:col-span-4 space-y-3">
                    <ImageFrame
                      src={editingProduct.imageUrl}
                      alt={editingProduct.name || 'Product preview'}
                      placeholderLabel="No Product Photo Uploaded"
                      placeholderSublabel="Upload your original garment photograph."
                      variant="product"
                      fit="cover"
                      className="w-full aspect-[3/4] rounded-xl"
                    />
                    <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#FAF2EA] border border-[#E2D6C8] rounded-md hover:border-[#FF005F] cursor-pointer">
                      <Upload className="w-4 h-4 text-[#FF005F]" />
                      <span>{uploadingImage ? 'Uploading Photo...' : 'Upload Product Photo'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploadingImage}
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const url = await uploadImageFile(file);
                            if (editingProduct.id) {
                              await patchProductImage(editingProduct.id, url, 'Product photo uploaded and saved.');
                            } else {
                              setEditingProduct((prev) => (prev ? { ...prev, imageUrl: url } : prev));
                              showSavedNotice('Photo uploaded — click Save Product below to finish adding this item.');
                            }
                          } catch (err: unknown) {
                            setError(err instanceof Error ? err.message : 'Upload failed.');
                          }
                        }}
                      />
                    </label>
                    {editingProduct.imageUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          if (editingProduct.id) {
                            void patchProductImage(editingProduct.id, '', 'Product photo removed.');
                          } else {
                            setEditingProduct((prev) => (prev ? { ...prev, imageUrl: '' } : prev));
                          }
                        }}
                        className="w-full text-xs text-[#57534E] hover:text-[#B80045] cursor-pointer"
                      >
                        Clear Photo
                      </button>
                    )}
                  </div>

                  <div className="md:col-span-8 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium mb-1">Product Name</label>
                        <input
                          type="text"
                          required
                          value={editingProduct.name || ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, name: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Price (₹)</label>
                        <input
                          type="number"
                          required
                          min={0}
                          max={100000}
                          value={editingProduct.price ?? 0}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              price: Number(e.target.value),
                            })
                          }
                          className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium mb-1">Category</label>
                        <select
                          value={editingProduct.categoryId || ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, categoryId: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                        >
                          {store.categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Colour</label>
                        <select
                          value={editingProduct.colourId || ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, colourId: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                        >
                          {store.colours.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Neckline</label>
                        <select
                          value={editingProduct.necklineId || ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, necklineId: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                        >
                          {store.necklines.map((n) => (
                            <option key={n.id} value={n.id}>
                              {n.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium mb-1">Fabric Note</label>
                        <input
                          type="text"
                          value={editingProduct.fabricNote || ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, fabricNote: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                        />
                      </div>
                      <div className="flex items-end pb-2">
                        <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editingProduct.inStock !== false}
                            onChange={(e) =>
                              setEditingProduct({ ...editingProduct, inStock: e.target.checked })
                            }
                            className="accent-[#FF005F]"
                          />
                          <span>In Stock & Available</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1.5">Available Sizes</label>
                      <div className="flex flex-wrap gap-2">
                        {ALL_PRODUCT_SIZES.map((sz) => {
                          const currentSizes = editingProduct.sizes ?? ALL_PRODUCT_SIZES;
                          const active = currentSizes.includes(sz);
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => {
                                const next = active
                                  ? currentSizes.filter((item) => item !== sz)
                                  : ALL_PRODUCT_SIZES.filter(
                                      (item) => item === sz || currentSizes.includes(item)
                                    );
                                setEditingProduct({
                                  ...editingProduct,
                                  sizes: next.length > 0 ? next : [sz],
                                });
                              }}
                              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#1C1917] text-white border-[#1C1917]'
                                  : 'bg-[#FFFBF7] text-[#57534E] border-[#E2D6C8] hover:border-[#FF005F]'
                              }`}
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1">Description</label>
                      <textarea
                        rows={3}
                        value={editingProduct.description || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, description: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={saving || uploadingImage}
                        className="px-5 py-2.5 rounded-md bg-[#FF005F] text-white text-sm font-semibold hover:bg-[#D90051] disabled:opacity-60 cursor-pointer"
                      >
                        {uploadingImage
                          ? 'Uploading Photo...'
                          : saving
                            ? 'Saving...'
                            : 'Save Product'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingProduct(null)}
                        className="px-4 py-2.5 rounded-md border border-[#E2D6C8] text-sm text-[#57534E] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {store.products.map((product) => {
                const cat = store.categories.find((c) => c.id === product.categoryId);
                return (
                  <div
                    key={product.id}
                    className="bg-white border border-[#EDE3D8] rounded-2xl overflow-hidden flex flex-col"
                  >
                    <ImageFrame
                      src={product.imageUrl}
                      alt={product.name}
                      placeholderLabel="Upload Garment Photo"
                      variant="product"
                      fit="cover"
                      className="w-full aspect-[4/3] border-0 border-b border-[#EDE3D8]"
                    />
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#57534E]">
                          {cat?.name || 'Uncategorized'} ·{' '}
                          {product.inStock ? 'In Stock' : 'Sold Out'}
                        </p>
                        <h3 className="text-base font-semibold text-[#1C1917] mt-1">
                          {product.name}
                        </h3>
                        <p className="text-sm font-semibold text-[#FF005F] mt-1 tabular-nums">
                          ₹{product.price.toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 pt-2 border-t border-[#F3EAE0]">
                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            setEditingProduct(product);
                            setTimeout(() => {
                              productFormRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start',
                              });
                            }, 40);
                          }}
                          className="flex-1 py-2 text-xs font-medium bg-[#FAF2EA] rounded-md hover:bg-[#FFE8DF] cursor-pointer"
                        >
                          Edit & Upload Photo
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteProduct(product.id)}
                          className="p-2 text-[#57534E] hover:text-[#B80045] cursor-pointer"
                          aria-label={`Delete ${product.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: CATEGORIES */}
        {activeTab === 'categories' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#1C1917]">
                Collection Categories & Cutout Photos
              </h2>
              <button
                type="button"
                onClick={() =>
                  setEditingCategory({
                    name: '',
                    description: '',
                    imageUrl: '',
                    order: store.categories.length + 1,
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#1E4D3B] text-white text-xs sm:text-sm font-medium cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Category</span>
              </button>
            </div>

            {editingCategory && (
              <form
                onSubmit={saveCategory}
                className="bg-white border border-[#EDE3D8] rounded-2xl p-6 space-y-5"
              >
                <h3 className="text-base font-semibold text-[#1C1917]">
                  {editingCategory.id ? 'Edit Category' : 'New Category'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  <div className="md:col-span-4 space-y-3">
                    <ImageFrame
                      src={editingCategory.imageUrl}
                      alt={editingCategory.name || 'Category cutout'}
                      placeholderLabel="Upload Cutout Photograph"
                      variant="cutout"
                      fit="contain"
                      className="w-full aspect-[4/3] rounded-xl"
                    />
                    <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#FAF2EA] border border-[#E2D6C8] rounded-md hover:border-[#FF005F] cursor-pointer">
                      <Upload className="w-4 h-4 text-[#FF005F]" />
                      <span>Upload Category Cutout</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const url = await uploadImageFile(file);
                            if (editingCategory.id) {
                              await patchCategoryImage(
                                editingCategory.id,
                                url,
                                'Category cutout uploaded and saved.'
                              );
                            } else {
                              setEditingCategory((prev) =>
                                prev ? { ...prev, imageUrl: url } : prev
                              );
                              showSavedNotice('Photo uploaded — click Save Category below to finish.');
                            }
                          } catch (err: unknown) {
                            setError(err instanceof Error ? err.message : 'Upload failed.');
                          }
                        }}
                      />
                    </label>
                  </div>
                  <div className="md:col-span-8 space-y-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">Category Name</label>
                      <input
                        type="text"
                        required
                        value={editingCategory.name || ''}
                        onChange={(e) =>
                          setEditingCategory({ ...editingCategory, name: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Short Description</label>
                      <textarea
                        rows={2}
                        value={editingCategory.description || ''}
                        onChange={(e) =>
                          setEditingCategory({
                            ...editingCategory,
                            description: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-5 py-2.5 rounded-md bg-[#FF005F] text-white text-sm font-semibold hover:bg-[#D90051] cursor-pointer"
                      >
                        Save Category
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCategory(null)}
                        className="px-4 py-2.5 rounded-md border border-[#E2D6C8] text-sm cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {store.categories.map((cat) => (
                <div
                  key={cat.id}
                  className="bg-white border border-[#EDE3D8] rounded-2xl overflow-hidden flex flex-col"
                >
                  <ImageFrame
                    src={cat.imageUrl}
                    alt={cat.name}
                    placeholderLabel={`${cat.name} Cutout`}
                    variant="cutout"
                    fit="contain"
                    className="w-full aspect-[4/3] border-0 border-b border-[#EDE3D8]"
                  />
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-[#1C1917]">{cat.name}</h3>
                      <p className="text-xs text-[#57534E] mt-1">{cat.description}</p>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-[#F3EAE0]">
                      <button
                        type="button"
                        onClick={() => setEditingCategory(cat)}
                        className="flex-1 py-2 text-xs font-medium bg-[#FAF2EA] rounded-md hover:bg-[#FFE8DF] cursor-pointer"
                      >
                        Edit & Upload Cutout
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCategory(cat.id)}
                        className="p-2 text-[#57534E] hover:text-[#B80045] cursor-pointer"
                        aria-label={`Delete ${cat.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: LOGO, MARQUEE & BANNERS */}
        {activeTab === 'homepage' && (
          <div className="space-y-6">
            {/* Logos & Marquee */}
            <div className="bg-white border border-[#EDE3D8] rounded-2xl p-6 space-y-6">
              <h2 className="text-lg font-semibold text-[#1C1917]">
                Brand Logos & Scrolling Marquee
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                {/* Header Logo Uploader */}
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#1E4D3B]">
                    Header Logo (Top-Left Menu)
                  </p>
                  <div className="p-5 rounded-xl bg-[#FFFBF7] border border-[#EDE3D8] flex items-center justify-center min-h-[110px]">
                    {settingsDraft.logoUrl ? (
                      <img
                        src={settingsDraft.logoUrl}
                        alt={`${settingsDraft.logoAlt} Header Logo`}
                        className="h-16 w-auto object-contain"
                      />
                    ) : (
                      <p className="text-xs text-[#57534E] text-center">
                        No header logo uploaded yet — showing Kudi Pataka wordmark fallback
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#FAF2EA] border border-[#E2D6C8] rounded-md hover:border-[#FF005F] cursor-pointer">
                      <Upload className="w-4 h-4 text-[#FF005F]" />
                      <span>Upload Header Logo</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const url = await uploadImageFile(file);
                            await saveSettings(
                              { ...settingsDraftRef.current, logoUrl: url },
                              'Header logo uploaded and saved.'
                            );
                          } catch (err: unknown) {
                            setError(err instanceof Error ? err.message : 'Header logo upload failed.');
                          }
                        }}
                      />
                    </label>
                    {settingsDraft.logoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          void saveSettings(
                            { ...settingsDraftRef.current, logoUrl: '' },
                            'Header logo removed.'
                          )
                        }
                        className="text-xs text-[#57534E] hover:text-[#B80045] cursor-pointer"
                      >
                        Remove Header Logo
                      </button>
                    )}
                  </div>
                </div>

                {/* Footer Logo Uploader */}
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#1E4D3B]">
                    Footer Logo (Bottom Section)
                  </p>
                  <div className="p-5 rounded-xl bg-[#FAF2EA] border border-[#EDE3D8] flex items-center justify-center min-h-[110px]">
                    {settingsDraft.footerLogoUrl ? (
                      <img
                        src={settingsDraft.footerLogoUrl}
                        alt={`${settingsDraft.logoAlt} Footer Logo`}
                        className="h-16 w-auto object-contain"
                      />
                    ) : (
                      <p className="text-xs text-[#57534E] text-center">
                        No footer logo uploaded yet — showing Kudi Pataka wordmark fallback
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#FAF2EA] border border-[#E2D6C8] rounded-md hover:border-[#FF005F] cursor-pointer">
                      <Upload className="w-4 h-4 text-[#FF005F]" />
                      <span>Upload Footer Logo</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const url = await uploadImageFile(file);
                            await saveSettings(
                              { ...settingsDraftRef.current, footerLogoUrl: url },
                              'Footer logo uploaded and saved.'
                            );
                          } catch (err: unknown) {
                            setError(err instanceof Error ? err.message : 'Footer logo upload failed.');
                          }
                        }}
                      />
                    </label>
                    {settingsDraft.footerLogoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          void saveSettings(
                            { ...settingsDraftRef.current, footerLogoUrl: '' },
                            'Footer logo removed.'
                          )
                        }
                        className="text-xs text-[#57534E] hover:text-[#B80045] cursor-pointer"
                      >
                        Remove Footer Logo
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-1 gap-6 items-start pt-4 border-t border-[#F3EAE0]">

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Section 1 Scrolling Marquee Text
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.marqueeText}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, marqueeText: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Explore Collections Heading
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.collectionsSection.heading}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          collectionsSection: {
                            ...settingsDraft.collectionsSection,
                            heading: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Explore Collections Subtitle
                    </label>
                    <textarea
                      rows={2}
                      value={settingsDraft.collectionsSection.subtitle}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          collectionsSection: {
                            ...settingsDraft.collectionsSection,
                            subtitle: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Bomb Banner */}
            <div className="bg-white border border-[#EDE3D8] rounded-2xl p-6 space-y-5">
              <h2 className="text-lg font-semibold text-[#1C1917]">
                Section 3: Promotional Banner One — Bomb Product (Convertible Kurti)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-5 space-y-3">
                  <ImageFrame
                    src={settingsDraft.bombBanner.imageUrl}
                    alt="Convertible Kurti Banner"
                    placeholderLabel="Upload Convertible Kurti Photograph"
                    variant="banner"
                    fit="cover"
                    className="w-full aspect-[4/3] rounded-xl"
                  />
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#FAF2EA] border border-[#E2D6C8] rounded-md hover:border-[#FF005F] cursor-pointer">
                      <Upload className="w-4 h-4 text-[#FF005F]" />
                      <span>Upload Banner Photo</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const url = await uploadImageFile(file);
                            const current = settingsDraftRef.current;
                            await saveSettings(
                              {
                                ...current,
                                bombBanner: { ...current.bombBanner, imageUrl: url },
                              },
                              'Banner photo uploaded and saved.'
                            );
                          } catch (err: unknown) {
                            setError(err instanceof Error ? err.message : 'Banner upload failed.');
                          }
                        }}
                      />
                    </label>
                    {settingsDraft.bombBanner.imageUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          const current = settingsDraftRef.current;
                          void saveSettings(
                            {
                              ...current,
                              bombBanner: { ...current.bombBanner, imageUrl: '' },
                            },
                            'Banner photo removed.'
                          );
                        }}
                        className="text-xs text-[#57534E] hover:text-[#B80045] cursor-pointer"
                      >
                        Remove Photo
                      </button>
                    )}
                  </div>
                </div>
                <div className="md:col-span-7 space-y-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Banner Heading</label>
                    <input
                      type="text"
                      value={settingsDraft.bombBanner.heading}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          bombBanner: { ...settingsDraft.bombBanner, heading: e.target.value },
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Short Description</label>
                    <textarea
                      rows={3}
                      value={settingsDraft.bombBanner.description}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          bombBanner: { ...settingsDraft.bombBanner, description: e.target.value },
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">Button Text</label>
                      <input
                        type="text"
                        value={settingsDraft.bombBanner.ctaText}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            bombBanner: { ...settingsDraft.bombBanner, ctaText: e.target.value },
                          })
                        }
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Target Collection</label>
                      <select
                        value={settingsDraft.bombBanner.ctaCategorySlug}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            bombBanner: {
                              ...settingsDraft.bombBanner,
                              ctaCategorySlug: e.target.value,
                            },
                          })
                        }
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                      >
                        {store.categories.map((c) => (
                          <option key={c.id} value={c.slug}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveSettings(settingsDraft, 'Homepage banners & logo updated.')}
                  className="px-6 py-3 rounded-md bg-[#FF005F] text-white text-sm font-semibold hover:bg-[#D90051] cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Homepage & Banner Changes'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: COLOURS & NECKLINES */}
        {activeTab === 'filters' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Colours */}
            <div className="bg-white border border-[#EDE3D8] rounded-2xl p-6 space-y-5">
              <h2 className="text-lg font-semibold text-[#1C1917]">Filter Colours</h2>
              <div className="space-y-2.5">
                {coloursDraft.map((col, idx) => (
                  <div key={col.id} className="flex items-center gap-3">
                    <input
                      type="color"
                      value={col.hex}
                      onChange={(e) => {
                        const next = [...coloursDraft];
                        next[idx] = { ...col, hex: e.target.value.toUpperCase() };
                        setColoursDraft(next);
                      }}
                      className="w-9 h-9 rounded border border-[#E2D6C8] cursor-pointer"
                    />
                    <input
                      type="text"
                      value={col.name}
                      onChange={(e) => {
                        const next = [...coloursDraft];
                        next[idx] = { ...col, name: e.target.value };
                        setColoursDraft(next);
                      }}
                      className="flex-1 px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setColoursDraft(coloursDraft.filter((item) => item.id !== col.id))
                      }
                      className="p-2 text-[#57534E] hover:text-[#B80045] cursor-pointer"
                      aria-label={`Remove ${col.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#F3EAE0] flex items-center gap-2">
                <input
                  type="color"
                  value={newColourHex}
                  onChange={(e) => setNewColourHex(e.target.value.toUpperCase())}
                  className="w-9 h-9 rounded border border-[#E2D6C8] cursor-pointer"
                />
                <input
                  type="text"
                  placeholder="New colour name"
                  value={newColourName}
                  onChange={(e) => setNewColourName(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newColourName.trim()) return;
                    setColoursDraft([
                      ...coloursDraft,
                      {
                        id: `col_${Date.now()}`,
                        name: newColourName.trim(),
                        hex: newColourHex,
                      },
                    ]);
                    setNewColourName('');
                  }}
                  className="px-3.5 py-2 text-xs font-medium bg-[#1E4D3B] text-white rounded-md cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>

            {/* Necklines */}
            <div className="bg-white border border-[#EDE3D8] rounded-2xl p-6 space-y-5">
              <h2 className="text-lg font-semibold text-[#1C1917]">Filter Necklines</h2>
              <div className="space-y-2.5">
                {necklinesDraft.map((neck, idx) => (
                  <div key={neck.id} className="flex items-center gap-3">
                    <input
                      type="text"
                      value={neck.name}
                      onChange={(e) => {
                        const next = [...necklinesDraft];
                        next[idx] = { ...neck, name: e.target.value };
                        setNecklinesDraft(next);
                      }}
                      className="flex-1 px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setNecklinesDraft(necklinesDraft.filter((item) => item.id !== neck.id))
                      }
                      className="p-2 text-[#57534E] hover:text-[#B80045] cursor-pointer"
                      aria-label={`Remove ${neck.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#F3EAE0] flex items-center gap-2">
                <input
                  type="text"
                  placeholder="New neckline option"
                  value={newNecklineName}
                  onChange={(e) => setNewNecklineName(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newNecklineName.trim()) return;
                    setNecklinesDraft([
                      ...necklinesDraft,
                      { id: `neck_${Date.now()}`, name: newNecklineName.trim() },
                    ]);
                    setNewNecklineName('');
                  }}
                  className="px-3.5 py-2 text-xs font-medium bg-[#1E4D3B] text-white rounded-md cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>

            <div className="md:col-span-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => saveFilters(coloursDraft, necklinesDraft)}
                className="px-6 py-3 rounded-md bg-[#FF005F] text-white text-sm font-semibold hover:bg-[#D90051] cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Filter Options'}
              </button>
            </div>
          </div>
        )}

        {/* TAB: SIZE CHART */}
        {activeTab === 'sizeChart' && (
          <div className="bg-white border border-[#EDE3D8] rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-[#1C1917]">
                Size Chart Image & Guide Note
              </h2>
              <p className="text-xs text-[#57534E] mt-1">
                Upload your original size chart picture. It appears when customers click the Size Guide link below product sizes or open Size Chart from the Shop the Mood sub-menu.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-6 space-y-3">
                <ImageFrame
                  src={settingsDraft.sizeChartImageUrl}
                  alt="Kudi Pataka Size Chart preview"
                  placeholderLabel="No Size Chart Photo Uploaded"
                  placeholderSublabel="Upload your original size chart graphic (JPG, PNG, or WEBP)."
                  variant="cutout"
                  fit="contain"
                  className="w-full aspect-[4/3] rounded-xl bg-[#FAF2EA]"
                />
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#FAF2EA] border border-[#E2D6C8] rounded-md hover:border-[#FF005F] cursor-pointer">
                    <Upload className="w-4 h-4 text-[#FF005F]" />
                    <span>Upload Size Chart Image</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const url = await uploadImageFile(file);
                          await saveSettings(
                            { ...settingsDraftRef.current, sizeChartImageUrl: url },
                            'Size chart image uploaded and saved.'
                          );
                        } catch (err: unknown) {
                          setError(
                            err instanceof Error ? err.message : 'Size chart upload failed.'
                          );
                        }
                      }}
                    />
                  </label>
                  {settingsDraft.sizeChartImageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        void saveSettings(
                          { ...settingsDraftRef.current, sizeChartImageUrl: '' },
                          'Size chart image removed.'
                        )
                      }
                      className="text-xs text-[#57534E] hover:text-[#B80045] cursor-pointer"
                    >
                      Remove Image
                    </button>
                  )}
                </div>
              </div>

              <div className="md:col-span-6 space-y-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Size Guide Note (shown above chart)
                  </label>
                  <textarea
                    rows={4}
                    value={settingsDraft.sizeChartNote || ''}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        sizeChartNote: e.target.value,
                      })
                    }
                    placeholder="Compare your bust, waist, and hip measurements against our chart to find your exact Kudi Pataka fit."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                  />
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveSettings(settingsDraft, 'Size chart updated.')}
                  className="px-6 py-3 rounded-md bg-[#FF005F] text-white text-sm font-semibold hover:bg-[#D90051] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Size Chart'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: INQUIRY FORM & FOOTER */}
        {activeTab === 'formFooter' && (
          <div className="space-y-6">
            <div className="bg-white border border-[#EDE3D8] rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-semibold text-[#1C1917]">
                Customer Inquiry Form Settings
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Form Heading</label>
                  <input
                    type="text"
                    value={settingsDraft.inquiryForm.heading}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        inquiryForm: { ...settingsDraft.inquiryForm, heading: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Submit Button Text</label>
                  <input
                    type="text"
                    value={settingsDraft.inquiryForm.submitButtonText}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        inquiryForm: {
                          ...settingsDraft.inquiryForm,
                          submitButtonText: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Form Subheading</label>
                <textarea
                  rows={2}
                  value={settingsDraft.inquiryForm.subheading}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      inquiryForm: { ...settingsDraft.inquiryForm, subheading: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {(
                  [
                    ['nameLabel', 'Name Label'],
                    ['emailLabel', 'Email Label'],
                    ['phoneLabel', 'Phone Label'],
                    ['interestLabel', 'Interest Label'],
                    ['messageLabel', 'Message Label'],
                  ] as const
                ).map(([key, title]) => (
                  <div key={key}>
                    <label className="block text-[11px] font-medium mb-1">{title}</label>
                    <input
                      type="text"
                      value={settingsDraft.inquiryForm[key]}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          inquiryForm: { ...settingsDraft.inquiryForm, [key]: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-2 text-xs bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                    />
                  </div>
                ))}
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Confirmation Message</label>
                <textarea
                  rows={2}
                  value={settingsDraft.inquiryForm.confirmationMessage}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      inquiryForm: {
                        ...settingsDraft.inquiryForm,
                        confirmationMessage: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                />
              </div>

              <div className="pt-3 border-t border-[#F3EAE0] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Owner Notification Email
                  </label>
                  <input
                    type="email"
                    placeholder="you@yourdomain.com"
                    value={settingsDraft.inquiryForm.ownerEmail || ''}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        inquiryForm: {
                          ...settingsDraft.inquiryForm,
                          ownerEmail: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                  />
                  <p className="text-[11px] text-[#57534E] mt-1">
                    Receives customer inquiries directly when RESEND_API_KEY is configured in Settings &gt; Secrets (plus one-tap email send).
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Owner WhatsApp Number (with country code)
                  </label>
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={settingsDraft.inquiryForm.ownerWhatsappNumber || ''}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        inquiryForm: {
                          ...settingsDraft.inquiryForm,
                          ownerWhatsappNumber: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                  />
                  <p className="text-[11px] text-[#57534E] mt-1">
                    Powers direct WhatsApp inquiry forwarding and the floating WhatsApp AI assistant handoff.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#EDE3D8] rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-semibold text-[#1C1917]">Footer Content & Policies</h2>
              <div>
                <label className="block text-xs font-medium mb-1">Brand Description</label>
                <textarea
                  rows={2}
                  value={settingsDraft.footer.brandDescription}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      footer: { ...settingsDraft.footer, brandDescription: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Support Email</label>
                  <input
                    type="email"
                    value={settingsDraft.footer.supportEmail}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        footer: { ...settingsDraft.footer, supportEmail: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Support Phone</label>
                  <input
                    type="text"
                    value={settingsDraft.footer.supportPhone}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        footer: { ...settingsDraft.footer, supportPhone: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Support Hours</label>
                  <input
                    type="text"
                    value={settingsDraft.footer.supportHours}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        footer: { ...settingsDraft.footer, supportHours: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Instagram Handle</label>
                  <input
                    type="text"
                    value={settingsDraft.footer.instagramHandle}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        footer: { ...settingsDraft.footer, instagramHandle: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Instagram URL</label>
                  <input
                    type="url"
                    value={settingsDraft.footer.instagramUrl}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        footer: { ...settingsDraft.footer, instagramUrl: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Copyright Text</label>
                  <input
                    type="text"
                    value={settingsDraft.footer.copyrightText}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        footer: { ...settingsDraft.footer, copyrightText: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Shipping Policy</label>
                  <textarea
                    rows={3}
                    value={settingsDraft.footer.shippingPolicy}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        footer: { ...settingsDraft.footer, shippingPolicy: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Return Policy</label>
                  <textarea
                    rows={3}
                    value={settingsDraft.footer.returnPolicy}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        footer: { ...settingsDraft.footer, returnPolicy: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Privacy Policy</label>
                  <textarea
                    rows={3}
                    value={settingsDraft.footer.privacyPolicy}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        footer: { ...settingsDraft.footer, privacyPolicy: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#FFFBF7] border border-[#E2D6C8] rounded-md"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveSettings(settingsDraft, 'Form & footer settings updated.')}
                  className="px-6 py-3 rounded-md bg-[#FF005F] text-white text-sm font-semibold hover:bg-[#D90051] cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Form & Footer Settings'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: INQUIRIES */}
        {activeTab === 'inquiries' && (
          <div className="bg-white border border-[#EDE3D8] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#1C1917]">
              Customer Inquiries & Bag Requests
            </h2>
            {inquiries.length === 0 ? (
              <p className="text-sm text-[#57534E] py-8 text-center">
                No customer inquiries submitted yet. Submissions from Section 5 and the Shopping Bag appear here.
              </p>
            ) : (
              <div className="space-y-4">
                {inquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="p-4 rounded-xl bg-[#FFFBF7] border border-[#EDE3D8] space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#1C1917]">
                          {inq.name} · <span className="font-normal text-[#57534E]">{inq.email}</span> ·{' '}
                          <span className="font-normal text-[#57534E] tabular-nums">{inq.phone}</span>
                        </p>
                        <p className="text-xs text-[#FF005F] font-medium mt-0.5">
                          Interest: {inq.productInterest} ·{' '}
                          {new Date(inq.createdAt).toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={inq.status}
                          onChange={(e) =>
                            updateInquiryStatus(
                              inq.id,
                              e.target.value as CustomerInquiry['status']
                            )
                          }
                          className="px-2.5 py-1.5 text-xs bg-white border border-[#E2D6C8] rounded-md"
                        >
                          <option value="new">New</option>
                          <option value="replied">Replied</option>
                          <option value="archived">Archived</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => deleteInquiry(inq.id)}
                          className="p-1.5 text-[#57534E] hover:text-[#B80045] cursor-pointer"
                          aria-label="Delete inquiry"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-[#44403C] whitespace-pre-line">{inq.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
