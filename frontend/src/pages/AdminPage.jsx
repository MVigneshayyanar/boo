import React, { useEffect, useMemo, useState } from 'react';
import {
  Package,
  CalendarPlus,
  History,
  CalendarCheck,
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  RotateCcw,
  FileText,
  BellRing,
  MessageCircle,
  Copy,
  ExternalLink,
  LogOut,
  Settings,
  Store,
  BarChart3,
  SlidersHorizontal,
  Download,
  ShoppingCart
} from 'lucide-react';
import {
  addDays,
  todayStr,
  daysBetween,
  formatDate,
  formatCurrency,
  resolveImageUrl,
  buildWhatsAppUrl,
  registerStore,
  loginStore,
  updateStoreProfile,
  fetchProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  fetchBookings,
  createBooking,
  updateBooking,
  deleteBooking,
  checkAvailability
} from '../api.js';
import InvoiceModal from '../components/InvoiceModal.jsx';
import SalesAnalytics from '../components/SalesAnalytics.jsx';
import SquareImageCropper from '../components/SquareImageCropper.jsx';
import ProductDetailModal from '../components/ProductDetailModal.jsx';

const STORE_SESSION_KEY = 'atelier_store_session_v1';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours sliding session
const CUSTOM_COLORS_KEY = 'atelier_custom_colors_v1';
const CUSTOM_TYPES_KEY = 'atelier_custom_types_v1';

const DEFAULT_COLORS = [
  'Crimson Red',
  'Gold',
  'Antique Gold',
  'Gold & Ruby',
  'Emerald Green',
  'Ivory',
  'Navy Blue',
  'Maroon',
  'Blush Pink',
  'Rose Gold',
  'Silver',
  'Champagne',
  'Royal Blue',
  'Peach',
  'Black'
];

const TYPES_BY_CATEGORY = {
  Dress: ['Bridal Lehenga', 'Silk Saree', 'Evening Gown', 'Sherwani', 'Anarkali', 'Indo-Western', 'Kurta Set', 'Dupatta'],
  Jewelry: ['Necklace Set', 'Choker Set', 'Earrings / Jhumkas', 'Bangles', 'Maang Tikka', 'Bridal Set', 'Ring', 'Bracelet']
};

const EMPTY_PRODUCT = {
  name: '',
  category: 'Dress',
  type: 'Bridal Lehenga',
  color: 'Crimson Red',
  price: '',
  priceVisible: true,
  isAvailable: true,
  storageLocation: '',
  imageUrl: ''
};

export default function AdminPage() {
  // Store auth session with 24-hour sliding inactivity expiry
  const [store, setStore] = useState(() => {
    try {
      const raw = localStorage.getItem(STORE_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      // Support both new { store, lastActiveAt } format and legacy raw store object
      const storedStore = parsed?.store || (parsed?.id ? parsed : null);
      const lastActiveAt = parsed?.lastActiveAt || 0;
      if (!storedStore || (lastActiveAt && Date.now() - lastActiveAt > SESSION_TTL_MS)) {
        localStorage.removeItem(STORE_SESSION_KEY);
        return null;
      }
      // Refresh activity timestamp on valid load
      localStorage.setItem(STORE_SESSION_KEY, JSON.stringify({ store: storedStore, lastActiveAt: Date.now() }));
      return storedStore;
    } catch {
      return null;
    }
  });
  const [authForm, setAuthForm] = useState({
    phone: '',
    password: ''
  });
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Dashboard state
  const [activeTab, setActiveTab] = useState('inventory');
  const [returnsSubTab, setReturnsSubTab] = useState('pickup'); // 'pickup' | 'today' | 'overdue'
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  async function handleInstallApp() {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice.catch(() => {});
    setInstallPrompt(null);
  }
  const [products, setProducts] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Invoice, View, Cart, Pickup & Return Storage modals
  const [invoiceBooking, setInvoiceBooking] = useState(null);
  const [viewingProduct, setViewingProduct] = useState(null);
  const [ownerCartOpen, setOwnerCartOpen] = useState(false);
  const [pickupBillModal, setPickupBillModal] = useState(null); // bill
  const [savingPickup, setSavingPickup] = useState(false);
  const [returnBillModal, setReturnBillModal] = useState(null); // { bill, storageByProductId: { [productId]: string } }
  const [savingReturn, setSavingReturn] = useState(false);

  // Inventory filters & product modal
  const [invSearch, setInvSearch] = useState('');
  const [invCategory, setInvCategory] = useState('All');
  const [invColor, setInvColor] = useState('All');
  const [invType, setInvType] = useState('All');
  const [invStatus, setInvStatus] = useState('All');
  const [invFiltersOpen, setInvFiltersOpen] = useState(false);

  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [cropFile, setCropFile] = useState(null);
  const [savingProduct, setSavingProduct] = useState(false);

  // Persistent custom colors
  const [customColors, setCustomColors] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CUSTOM_COLORS_KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [addingColor, setAddingColor] = useState(false);
  const [newColorInput, setNewColorInput] = useState('');

  // Persistent custom types per category
  const [customTypes, setCustomTypes] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CUSTOM_TYPES_KEY) || '{}');
      return saved && typeof saved === 'object' ? saved : {};
    } catch {
      return {};
    }
  });
  const [addingType, setAddingType] = useState(false);
  const [newTypeInput, setNewTypeInput] = useState('');

  const availableTypesForCategory = useMemo(() => {
    const cat = productForm.category || 'Dress';
    const map = new Map();
    const add = (t) => {
      const trimmed = String(t || '').trim();
      if (!trimmed) return;
      const key = trimmed.toLowerCase();
      if (!map.has(key)) map.set(key, trimmed);
    };
    (TYPES_BY_CATEGORY[cat] || []).forEach(add);
    (customTypes[cat] || []).forEach(add);
    products.filter((p) => p.category === cat).forEach((p) => add(p.type));
    return Array.from(map.values());
  }, [productForm.category, customTypes, products]);

  function handleSaveNewType() {
    const trimmed = newTypeInput.trim();
    if (!trimmed) return;
    const cat = productForm.category || 'Dress';
    const exists = availableTypesForCategory.some((t) => t.toLowerCase() === trimmed.toLowerCase());
    if (!exists) {
      const next = { ...customTypes, [cat]: [...(customTypes[cat] || []), trimmed] };
      setCustomTypes(next);
      try {
        localStorage.setItem(CUSTOM_TYPES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
    setProductForm((p) => ({ ...p, type: trimmed }));
    setNewTypeInput('');
    setAddingType(false);
  }

  // Booking creation state (cart from Inventory + 2-step checkout)
  const [bookingStep, setBookingStep] = useState(1); // 1 = Customer & Products, 2 = Review & Payment
  const [bookingItems, setBookingItems] = useState([]); // [{ productId, price }]
  const [bookingProductSearch, setBookingProductSearch] = useState('');
  const [bookingPickerOpen, setBookingPickerOpen] = useState(false);
  const [bookingAvailMap, setBookingAvailMap] = useState({}); // { [productId]: availabilityResult }
  const [bookingForm, setBookingForm] = useState({
    customerName: '',
    customerPhone: '',
    functionDate: addDays(todayStr(), 3),
    collectionDate: addDays(todayStr(), 2),
    returnDate: addDays(todayStr(), 4),
    editDates: false,
    discountType: 'none',
    discountValue: '',
    advancePaid: '',
    notes: ''
  });
  const [submittingBooking, setSubmittingBooking] = useState(false);

  // Booking history filter
  const [historyStatus, setHistoryStatus] = useState('All');
  const [historySearch, setHistorySearch] = useState('');

  // Availability checker
  const [availMode, setAvailMode] = useState('functionDate');
  const [availDate, setAvailDate] = useState(addDays(todayStr(), 3));
  const [availStart, setAvailStart] = useState(addDays(todayStr(), 2));
  const [availEnd, setAvailEnd] = useState(addDays(todayStr(), 4));
  const [availResult, setAvailResult] = useState(null);

  // Store Settings form
  const [settingsForm, setSettingsForm] = useState({
    name: '',
    address: '',
    gstin: '',
    phone: '',
    description: ''
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const showBanner = (type, text) => {
    setBanner({ type, text });
    setTimeout(() => setBanner((prev) => (prev?.text === text ? null : prev)), 5000);
  };

  function persistStore(nextStore) {
    setStore(nextStore);
    if (nextStore) {
      localStorage.setItem(STORE_SESSION_KEY, JSON.stringify({ store: nextStore, lastActiveAt: Date.now() }));
    } else {
      localStorage.removeItem(STORE_SESSION_KEY);
    }
  }

  // Capture incoming ?cart=... link from Customer WhatsApp booking request
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cartParam = params.get('cart');
    if (cartParam) {
      try {
        sessionStorage.setItem('vizha_pending_cart', cartParam);
      } catch {
        // ignore
      }
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Hydrate pending WhatsApp cart once owner is logged in & products are loaded
  useEffect(() => {
    if (!store?.id || products.length === 0) return;
    let raw = null;
    try {
      raw = sessionStorage.getItem('vizha_pending_cart');
    } catch {
      return;
    }
    if (!raw) return;

    try {
      const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
      const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
      const bin = atob(padded);
      const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
      const parsed = JSON.parse(new TextDecoder().decode(bytes));

      const matchedItems = (parsed.ids || [])
        .map((id) => products.find((p) => Number(p.id) === Number(id)))
        .filter(Boolean)
        .map((p) => ({ productId: p.id, price: String(p.price) }));

      if (matchedItems.length > 0) {
        setBookingItems(matchedItems);
      }
      setBookingForm((prev) => ({
        ...prev,
        customerName: parsed.n || prev.customerName,
        customerPhone: parsed.p || prev.customerPhone,
        functionDate: parsed.d || prev.functionDate,
        collectionDate: parsed.s || (parsed.d ? addDays(parsed.d, -1) : prev.collectionDate),
        returnDate: parsed.e || (parsed.d ? addDays(parsed.d, 1) : prev.returnDate),
        editDates: Boolean(parsed.c),
        notes: parsed.nt || ''
      }));
      setOwnerCartOpen(true);
      showBanner('success', `Loaded WhatsApp booking request from ${parsed.n || 'Customer'} (${matchedItems.length} item${matchedItems.length === 1 ? '' : 's'})!`);
    } catch (err) {
      console.error('Failed to parse WhatsApp cart link:', err);
    } finally {
      try {
        sessionStorage.removeItem('vizha_pending_cart');
      } catch {
        // ignore
      }
    }
  }, [store?.id, products]);

  // Sliding 24-hour session activity tracker & auto-logout
  useEffect(() => {
    if (!store?.id) return;
    let lastTouch = Date.now();

    const touchSession = () => {
      const now = Date.now();
      if (now - lastTouch < 30000) return; // throttle writes to every 30s
      lastTouch = now;
      try {
        const raw = localStorage.getItem(STORE_SESSION_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed?.lastActiveAt && now - parsed.lastActiveAt > SESSION_TTL_MS) {
          persistStore(null);
          setAuthError('Session expired after 24 hours of inactivity. Please log in again.');
          return;
        }
        localStorage.setItem(STORE_SESSION_KEY, JSON.stringify({ store, lastActiveAt: now }));
      } catch {
        // ignore
      }
    };

    const checkExpiry = () => {
      try {
        const raw = localStorage.getItem(STORE_SESSION_KEY);
        if (!raw) {
          persistStore(null);
          return;
        }
        const parsed = JSON.parse(raw);
        if (parsed?.lastActiveAt && Date.now() - parsed.lastActiveAt > SESSION_TTL_MS) {
          persistStore(null);
          setAuthError('Session expired after 24 hours of inactivity. Please log in again.');
        }
      } catch {
        // ignore
      }
    };

    window.addEventListener('click', touchSession);
    window.addEventListener('keydown', touchSession);
    window.addEventListener('touchstart', touchSession);
    const interval = setInterval(checkExpiry, 60000);

    return () => {
      window.removeEventListener('click', touchSession);
      window.removeEventListener('keydown', touchSession);
      window.removeEventListener('touchstart', touchSession);
      clearInterval(interval);
    };
  }, [store?.id]);

  async function loadAll(currentStore = store) {
    if (!currentStore?.id) return;
    setLoading(true);
    try {
      const [prodRes, bookRes] = await Promise.all([
        fetchProducts({ storeId: currentStore.id }),
        fetchBookings({ storeId: currentStore.id })
      ]);
      setProducts(prodRes.items || []);
      setBookings(bookRes.items || []);
    } catch (err) {
      showBanner('error', err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (store?.id) {
      loadAll(store);
      setSettingsForm({
        name: store.name || '',
        address: store.address || '',
        gstin: store.gstin || '',
        phone: store.phone || '',
        description: store.description || ''
      });
    }
  }, [store?.id]);

  // Auth handlers (Login only - new stores are registered via /master)
  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await loginStore({ phone: authForm.phone, password: authForm.password });
      persistStore(res.store);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    persistStore(null);
    setProducts([]);
    setBookings([]);
  }

  // Available colors for Add/Edit dropdown
  const availableColors = useMemo(() => {
    const map = new Map();
    const add = (c) => {
      const trimmed = String(c || '').trim();
      if (!trimmed) return;
      const key = trimmed.toLowerCase();
      if (!map.has(key)) map.set(key, trimmed);
    };
    DEFAULT_COLORS.forEach(add);
    customColors.forEach(add);
    products.forEach((p) => add(p.color));
    return Array.from(map.values());
  }, [customColors, products]);

  function handleSaveNewColor() {
    const trimmed = newColorInput.trim();
    if (!trimmed) return;
    const exists = availableColors.some((c) => c.toLowerCase() === trimmed.toLowerCase());
    if (!exists) {
      const next = [...customColors, trimmed];
      setCustomColors(next);
      try {
        localStorage.setItem(CUSTOM_COLORS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
    setProductForm((p) => ({ ...p, color: trimmed }));
    setNewColorInput('');
    setAddingColor(false);
  }

  // Inventory filter options
  const invHasDress = useMemo(() => products.some((p) => p.category === 'Dress'), [products]);
  const invHasJewelry = useMemo(() => products.some((p) => p.category === 'Jewelry'), [products]);
  const showInvCategoryFilter = invHasDress && invHasJewelry;
  const invColorOptions = useMemo(() => ['All', ...Array.from(new Set(products.map((p) => p.color).filter(Boolean))).sort()], [products]);
  const invTypeOptions = useMemo(() => ['All', ...Array.from(new Set(products.map((p) => p.type).filter(Boolean))).sort()], [products]);

  // Live rental status per product (from active bookings: Overdue / Rented Out / Available / Unavailable)
  const productLiveStatusMap = useMemo(() => {
    const map = {};
    const nowStr = todayStr();
    for (const b of bookings) {
      if (b.status === 'Returned' || b.status === 'Cancelled') continue;
      const isOverdue = b.returnDate < nowStr;
      const isOutNow = b.status === 'Collected' || (b.collectionDate <= nowStr && b.returnDate >= nowStr);
      if (isOverdue) {
        map[b.productId] = { label: 'Overdue', badge: 'badge-red', key: 'Overdue', booking: b };
      } else if (isOutNow && map[b.productId]?.key !== 'Overdue') {
        map[b.productId] = { label: 'Rented Out', badge: 'badge-red', key: 'Rented Out', booking: b };
      }
    }
    return map;
  }, [bookings]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const live = productLiveStatusMap[p.id];
      const effectiveStatus = !p.isAvailable ? 'Unavailable' : live ? live.key : 'Available';

      if (invCategory !== 'All' && p.category !== invCategory) return false;
      if (invColor !== 'All' && p.color !== invColor) return false;
      if (invType !== 'All' && p.type !== invType) return false;
      if (invStatus !== 'All' && effectiveStatus !== invStatus) return false;
      if (invSearch.trim()) {
        const q = invSearch.toLowerCase();
        return (
          (p.itemCode && p.itemCode.toLowerCase().includes(q)) ||
          p.name.toLowerCase().includes(q) ||
          p.type.toLowerCase().includes(q) ||
          p.color.toLowerCase().includes(q) ||
          p.storageLocation.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, productLiveStatusMap, invCategory, invColor, invType, invStatus, invSearch]);

  // Group multi-product bookings from the same customer & rental dates into a single bill
  function groupBookingsIntoBills(list) {
    const map = new Map();
    for (const b of list) {
      const key = `${(b.customerName || '').trim().toLowerCase()}|${(b.customerPhone || '').trim()}|${b.functionDate}|${b.collectionDate}|${b.returnDate}`;
      const itemBalance =
        b.status === 'Picked Up' || b.status === 'Collected' || b.status === 'Returned'
          ? 0
          : Math.max(0, Number(b.finalPrice || 0) - Number(b.advancePaid || 0));
      const existing = map.get(key);
      if (existing) {
        existing.items.push(b);
        existing.totalBase += Number(b.basePrice || 0);
        existing.totalDiscount += Number(b.discountAmount || 0);
        existing.totalFinal += Number(b.finalPrice || 0);
        existing.totalAdvance += Number(b.advancePaid || 0);
        existing.totalBalance += itemBalance;
      } else {
        map.set(key, {
          key,
          id: b.id,
          customerName: b.customerName,
          customerPhone: b.customerPhone,
          functionDate: b.functionDate,
          collectionDate: b.collectionDate,
          returnDate: b.returnDate,
          status: b.status,
          items: [b],
          totalBase: Number(b.basePrice || 0),
          totalDiscount: Number(b.discountAmount || 0),
          totalFinal: Number(b.finalPrice || 0),
          totalAdvance: Number(b.advancePaid || 0),
          totalBalance: itemBalance
        });
      }
    }
    return Array.from(map.values());
  }

  // Today's Pickups, Today's Returns & Overdue Returns (grouped by bill)
  const today = todayStr();
  const activeReturns = useMemo(() => {
    const active = bookings.filter((b) => b.status !== 'Returned' && b.status !== 'Cancelled');
    const pendingPickups = groupBookingsIntoBills(
      active
        .filter((b) => (b.status === 'Booked' || b.status === 'Confirmed') && b.collectionDate <= today && b.returnDate >= today)
        .sort((a, b) => a.collectionDate.localeCompare(b.collectionDate))
    );
    const overdue = groupBookingsIntoBills(
      active.filter((b) => b.returnDate < today).sort((a, b) => a.returnDate.localeCompare(b.returnDate))
    );
    const dueToday = groupBookingsIntoBills(active.filter((b) => b.returnDate === today));
    return { pendingPickups, overdue, dueToday, totalCount: overdue.length + dueToday.length + pendingPickups.length };
  }, [bookings, today]);

  // Live availability check for all products in the booking date window
  useEffect(() => {
    if (
      activeTab !== 'book' ||
      !store?.id ||
      !bookingForm.collectionDate ||
      !bookingForm.returnDate ||
      bookingForm.collectionDate > bookingForm.returnDate
    ) {
      return;
    }
    let cancelled = false;
    checkAvailability({
      storeId: store.id,
      startDate: bookingForm.collectionDate,
      endDate: bookingForm.returnDate
    })
      .then((res) => {
        if (cancelled) return;
        const map = {};
        (res.items || []).forEach((it) => {
          map[it.id] = it;
        });
        setBookingAvailMap(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeTab, store?.id, bookingForm.collectionDate, bookingForm.returnDate]);

  const searchableBookingProducts = useMemo(() => {
    const q = bookingProductSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (!q) return true;
      return (
        (p.itemCode && p.itemCode.toLowerCase().includes(q)) ||
        p.name.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q) ||
        p.color.toLowerCase().includes(q) ||
        p.storageLocation.toLowerCase().includes(q)
      );
    });
  }, [products, bookingProductSearch]);

  function toggleBookingItem(product) {
    setBookingItems((prev) => {
      const exists = prev.some((it) => it.productId === product.id);
      if (exists) return prev.filter((it) => it.productId !== product.id);
      return [...prev, { productId: product.id, price: String(product.price) }];
    });
  }

  function updateBookingItemPrice(productId, newPrice) {
    setBookingItems((prev) =>
      prev.map((it) => (it.productId === productId ? { ...it, price: newPrice } : it))
    );
  }

  // Availability checker tab loader
  useEffect(() => {
    if (activeTab !== 'availability' || !store?.id) return;
    if (availMode === 'customRange' && (!availStart || !availEnd || availStart > availEnd)) return;
    const params =
      availMode === 'functionDate'
        ? { storeId: store.id, date: availDate }
        : { storeId: store.id, startDate: availStart, endDate: availEnd };
    checkAvailability(params)
      .then((res) => setAvailResult(res))
      .catch((err) => showBanner('error', err.message));
  }, [activeTab, store?.id, availMode, availDate, availStart, availEnd]);

  const filteredBookings = useMemo(() => {
    const normalizeStatus = (s) => (s === 'Confirmed' ? 'Booked' : s === 'Collected' ? 'Picked Up' : s);
    return bookings.filter((b) => {
      if (historyStatus !== 'All' && normalizeStatus(b.status) !== historyStatus) return false;
      if (historySearch.trim()) {
        const q = historySearch.toLowerCase();
        return (
          b.customerName.toLowerCase().includes(q) ||
          b.customerPhone.toLowerCase().includes(q) ||
          b.productName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [bookings, historyStatus, historySearch]);

  // Product modal handlers
  function openNewProductModal() {
    setEditingProduct({});
    setProductForm(EMPTY_PRODUCT);
    setImageFile(null);
    setImagePreview('');
    setAddingColor(false);
  }

  function openEditProductModal(product) {
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      category: product.category,
      type: product.type,
      color: product.color,
      price: String(product.price),
      priceVisible: product.priceVisible,
      isAvailable: product.isAvailable,
      storageLocation: product.storageLocation,
      imageUrl: product.imageUrl
    });
    setImageFile(null);
    setImagePreview(resolveImageUrl(product.imageUrl));
    setAddingColor(false);
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const fd = new FormData();
      fd.append('storeId', String(store.id));
      fd.append('name', productForm.name);
      fd.append('category', productForm.category);
      fd.append('type', productForm.type);
      fd.append('color', productForm.color);
      fd.append('price', productForm.price);
      fd.append('priceVisible', String(productForm.priceVisible));
      fd.append('isAvailable', String(productForm.isAvailable));
      fd.append('storageLocation', productForm.storageLocation);
      if (imageFile) {
        fd.append('image', imageFile);
      } else {
        fd.append('imageUrl', productForm.imageUrl);
      }

      if (editingProduct?.id) {
        await updateProduct(editingProduct.id, fd);
        showBanner('success', `Updated "${productForm.name}".`);
      } else {
        await createProduct(fd);
        showBanner('success', `Added "${productForm.name}" to inventory.`);
      }
      setEditingProduct(null);
      await loadAll();
    } catch (err) {
      showBanner('error', err.message);
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleQuickToggle(product, field) {
    try {
      await updateProduct(product.id, { [field]: !product[field] });
      await loadAll();
    } catch (err) {
      showBanner('error', err.message);
    }
  }

  async function handleDeleteProduct(product) {
    if (!window.confirm(`Delete "${product.name}"?`)) return;
    try {
      await deleteProduct(product.id);
      setBookingItems((prev) => prev.filter((it) => it.productId !== product.id));
      showBanner('success', `Deleted "${product.name}".`);
      await loadAll();
    } catch (err) {
      showBanner('error', err.message);
    }
  }

  function addProductToCart(product) {
    setBookingItems((prev) => {
      const exists = prev.some((it) => it.productId === product.id);
      if (exists) {
        return prev.filter((it) => it.productId !== product.id);
      }
      return [...prev, { productId: product.id, price: String(product.price) }];
    });
  }

  function startBookingForProduct(product) {
    setBookingItems((prev) => {
      const exists = prev.some((it) => it.productId === product.id);
      return exists ? prev : [...prev, { productId: product.id, price: String(product.price) }];
    });
    setBookingStep(1);
    setActiveTab('book');
  }

  function handleFunctionDateChange(fnDate) {
    setBookingForm((prev) => ({
      ...prev,
      functionDate: fnDate,
      collectionDate: prev.editDates ? prev.collectionDate : addDays(fnDate, -1),
      returnDate: prev.editDates ? prev.returnDate : addDays(fnDate, 1)
    }));
  }

  const pricingPreview = useMemo(() => {
    const base = bookingItems.reduce((sum, it) => sum + Math.max(0, Number(it.price) || 0), 0);
    const dVal = Math.max(0, Number(bookingForm.discountValue) || 0);
    let discountAmount = 0;
    if (bookingForm.discountType === 'percentage') {
      discountAmount = Number(((base * Math.min(100, dVal)) / 100).toFixed(2));
    } else if (bookingForm.discountType === 'amount') {
      discountAmount = Math.min(base, dVal);
    }
    const finalPrice = Math.max(0, Number((base - discountAmount).toFixed(2)));
    const advancePaid = Math.min(finalPrice, Math.max(0, Number(bookingForm.advancePaid) || 0));
    const balanceDue = Math.max(0, Number((finalPrice - advancePaid).toFixed(2)));
    const hasUnavailable = bookingItems.some((it) => {
      const av = bookingAvailMap[it.productId];
      return av && !av.availableForDates;
    });
    return { base, discountAmount, finalPrice, advancePaid, balanceDue, hasUnavailable };
  }, [bookingItems, bookingForm.discountType, bookingForm.discountValue, bookingForm.advancePaid, bookingAvailMap]);

  async function handleCreateBooking(e) {
    e.preventDefault();
    if (bookingItems.length === 0) {
      showBanner('error', 'Please select at least one product to book.');
      return;
    }
    setSubmittingBooking(true);
    try {
      const totalBase = pricingPreview.base || 1;
      const fixedDiscountTotal = bookingForm.discountType === 'amount' ? pricingPreview.discountAmount : 0;
      const totalAdvance = pricingPreview.advancePaid;
      let allocatedDiscount = 0;
      let allocatedAdvance = 0;
      const createdBookings = [];
      let anyPriceSynced = false;

      for (let i = 0; i < bookingItems.length; i++) {
        const it = bookingItems[i];
        const itemPrice = Math.max(0, Number(it.price) || 0);
        let itemDiscountType = bookingForm.discountType;
        let itemDiscountValue = Number(bookingForm.discountValue) || 0;

        if (bookingForm.discountType === 'amount') {
          if (i === bookingItems.length - 1) {
            itemDiscountValue = Math.max(0, Number((fixedDiscountTotal - allocatedDiscount).toFixed(2)));
          } else {
            itemDiscountValue = Number(((itemPrice / totalBase) * fixedDiscountTotal).toFixed(2));
            allocatedDiscount += itemDiscountValue;
          }
        }

        let itemAdvance = 0;
        if (totalAdvance > 0) {
          if (i === bookingItems.length - 1) {
            itemAdvance = Math.max(0, Number((totalAdvance - allocatedAdvance).toFixed(2)));
          } else {
            itemAdvance = Number(((itemPrice / totalBase) * totalAdvance).toFixed(2));
            allocatedAdvance += itemAdvance;
          }
        }

        const res = await createBooking({
          storeId: store.id,
          productId: Number(it.productId),
          customerName: bookingForm.customerName,
          customerPhone: bookingForm.customerPhone,
          functionDate: bookingForm.functionDate,
          collectionDate: bookingForm.collectionDate,
          returnDate: bookingForm.returnDate,
          price: itemPrice,
          discountType: itemDiscountType,
          discountValue: itemDiscountValue,
          advancePaid: itemAdvance,
          notes: bookingForm.notes
        });
        createdBookings.push(res.booking);
        if (res.inventoryPriceUpdated) anyPriceSynced = true;
      }

      const msg = anyPriceSynced
        ? `Booked ${createdBookings.length} item(s) for ${bookingForm.customerName}! Updated inventory prices automatically.`
        : `Booked ${createdBookings.length} item(s) for ${bookingForm.customerName}! Balance due at pickup: ${formatCurrency(pricingPreview.balanceDue)}.`;
      showBanner('success', msg);
      setInvoiceBooking(createdBookings);
      setBookingItems([]);
      setBookingStep(1);
      setBookingPickerOpen(false);
      setBookingProductSearch('');
      setBookingForm((prev) => ({
        ...prev,
        customerName: '',
        customerPhone: '',
        discountType: 'none',
        discountValue: '',
        advancePaid: '',
        notes: ''
      }));
      await loadAll();
    } catch (err) {
      showBanner('error', err.message);
    } finally {
      setSubmittingBooking(false);
    }
  }

  async function handleStatusChange(bookingId, newStatus) {
    try {
      await updateBooking(bookingId, { status: newStatus });
      showBanner('success', `Booking #${bookingId} marked as ${newStatus}.`);
      await loadAll();
    } catch (err) {
      showBanner('error', err.message);
    }
  }

  async function handleDeleteBooking(bookingId) {
    if (!window.confirm(`Delete booking #${bookingId}?`)) return;
    try {
      await deleteBooking(bookingId);
      showBanner('success', `Booking #${bookingId} deleted.`);
      await loadAll();
    } catch (err) {
      showBanner('error', err.message);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await updateStoreProfile(store.id, settingsForm);
      persistStore(res.store);
      showBanner('success', 'Store profile & invoice details updated.');
    } catch (err) {
      showBanner('error', err.message);
    } finally {
      setSavingSettings(false);
    }
  }

  const allBillsCount = useMemo(() => groupBookingsIntoBills(bookings).length, [bookings]);
  const filteredBills = useMemo(() => groupBookingsIntoBills(filteredBookings), [filteredBookings]);

  function openReturnStorageModal(bill) {
    const storageByProductId = {};
    bill.items.forEach((it) => {
      const prod = products.find((p) => p.id === it.productId);
      storageByProductId[it.productId] = prod?.storageLocation || it.productStorageLocation || '';
    });
    setReturnBillModal({ bill, storageByProductId });
  }

  async function handleConfirmReturnWithStorage(e) {
    e.preventDefault();
    if (!returnBillModal) return;
    setSavingReturn(true);
    try {
      const { bill, storageByProductId } = returnBillModal;
      // 1. Update each returned product's storage location in inventory
      await Promise.all(
        bill.items.map((item) =>
          updateProduct(item.productId, {
            storageLocation: (storageByProductId[item.productId] || '').trim()
          })
        )
      );
      // 2. Mark all items in the bill as Returned
      await Promise.all(bill.items.map((item) => updateBooking(item.id, { status: 'Returned' })));
      showBanner('success', `Bill #${bill.id} marked Returned & storage locations updated!`);
      setReturnBillModal(null);
      await loadAll();
    } catch (err) {
      showBanner('error', err.message);
    } finally {
      setSavingReturn(false);
    }
  }

  async function handleConfirmDeliverPickup() {
    if (!pickupBillModal) return;
    setSavingPickup(true);
    try {
      const bill = pickupBillModal;
      await Promise.all(
        bill.items.map((item) => updateBooking(item.id, { status: 'Picked Up', collectRemaining: true }))
      );
      const msg =
        bill.totalBalance > 0
          ? `Bill #${bill.id} delivered! Collected ${formatCurrency(bill.totalBalance)} and marked Picked Up.`
          : `Bill #${bill.id} delivered and marked Picked Up!`;
      showBanner('success', msg);
      setPickupBillModal(null);
      await loadAll();
    } catch (err) {
      showBanner('error', err.message);
    } finally {
      setSavingPickup(false);
    }
  }

  async function handleBillStatusChange(bill, newStatus, extra = {}) {
    if (newStatus === 'Returned') {
      openReturnStorageModal(bill);
      return;
    }
    if (newStatus === 'Picked Up') {
      setPickupBillModal(bill);
      return;
    }
    try {
      await Promise.all(bill.items.map((item) => updateBooking(item.id, { status: newStatus, ...extra })));
      showBanner('success', `Bill #${bill.id} (${bill.items.length} item${bill.items.length === 1 ? '' : 's'}) marked as ${newStatus}.`);
      await loadAll();
    } catch (err) {
      showBanner('error', err.message);
    }
  }

  async function handleDeleteBill(bill) {
    if (!window.confirm(`Delete bill #${bill.id} (${bill.items.length} item${bill.items.length === 1 ? '' : 's'})?`)) return;
    try {
      await Promise.all(bill.items.map((item) => deleteBooking(item.id)));
      showBanner('success', `Bill #${bill.id} deleted.`);
      await loadAll();
    } catch (err) {
      showBanner('error', err.message);
    }
  }

  function buildBillReminderUrl(bill, isOverdue) {
    const daysLate = isOverdue ? daysBetween(bill.returnDate, today) : 0;
    const itemNames = bill.items.map((it) => it.productName).join(', ');
    const msg = isOverdue
      ? `Hello ${bill.customerName}, this is a gentle reminder from *${store.name}* that your rented items (*${itemNames}*) were due for return on *${bill.returnDate}* (${daysLate} day${daysLate === 1 ? '' : 's'} overdue). Please arrange the return at the earliest. Thank you!`
      : `Hello ${bill.customerName}, this is a friendly reminder from *${store.name}* that your rented items (*${itemNames}*) are scheduled for return *today (${bill.returnDate})*. Thank you!`;
    return buildWhatsAppUrl(bill.customerPhone, msg);
  }

  // ========================
  // STORE LOGIN SCREEN (Register moved to /master)
  // ========================
  if (!store) {
    return (
      <div className="login-shell">
        <div className="login-frame">
          {/* Left Luxury Editorial Panel */}
          <div className="login-brand-panel">
            <div style={{ position: 'relative', zIndex: 1 }}>
              <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.18em', color: '#e5c176', fontWeight: 600 }}>
                Bridal &amp; Boutique Suite
              </div>
              <h1 style={{ margin: '10px 0 4px', fontSize: '2.35rem', fontWeight: 700, letterSpacing: '0.01em' }}>
                Vizha
              </h1>
              <div style={{ fontSize: '0.92rem', color: 'rgba(255,255,255,0.78)', lineHeight: 1.55 }}>
                Jewelry &amp; Dress Rental Management for modern boutiques.
              </div>
            </div>

            <div className="login-brand-features" style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: 12, marginTop: 28 }}>
              {[
                { title: 'Sequential Item Codes', desc: 'Track every ornament & outfit from #001 onwards' },
                { title: 'Auto Rental Schedules', desc: 'Instant -1/+1 collection & return date checks' },
                { title: 'PDF Invoices & WhatsApp', desc: 'Share bills & return reminders in one tap' }
              ].map((item) => (
                <div key={item.title} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <Sparkles size={15} color="#e5c176" style={{ marginTop: 3, flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#fff' }}>{item.title}</div>
                    <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.68)' }}>{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="login-brand-footer" style={{ position: 'relative', zIndex: 1, fontSize: '0.72rem', color: 'rgba(255,255,255,0.52)', marginTop: 24 }}>
              Vizha Rental Platform
            </div>
          </div>

          {/* Right Login Form Panel */}
          <div className="login-form-panel">
            <div style={{ marginBottom: 22 }}>
              <h2 style={{ margin: '0 0 6px', fontSize: '1.55rem' }}>Store Sign In</h2>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
                Enter your registered 10-digit store phone &amp; password.
              </p>
            </div>

            {authError && (
              <div className="alert alert-error">
                <AlertTriangle size={17} /> <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
              <div className="field">
                <label>10-Digit Store Phone *</label>
                <input
                  type="tel"
                  required
                  inputMode="numeric"
                  maxLength={10}
                  pattern="[0-9]{10}"
                  placeholder="Enter 10-digit mobile number"
                  value={authForm.phone}
                  onChange={(e) =>
                    setAuthForm((f) => ({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))
                  }
                />
              </div>

              <div className="field">
                <label>Password *</label>
                <input
                  type="password"
                  required
                  placeholder="Enter password"
                  value={authForm.password}
                  onChange={(e) => setAuthForm((f) => ({ ...f, password: e.target.value }))}
                />
              </div>

              <button
                type="submit"
                className="btn btn-gold"
                disabled={authLoading}
                style={{
                  marginTop: 6,
                  padding: '12px 18px',
                  background: 'linear-gradient(135deg, #c4923a, #8c621d)'
                }}
              >
                <Store size={16} /> {authLoading ? 'Signing in...' : 'Sign In to Store'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ========================
  // STORE ADMIN DASHBOARD
  // ========================
  const customerStoreUrl = `${window.location.origin}/store/${store.storeHash}`;

  return (
    <div>
      {/* Single-Line Sticky Topbar (Store ID moved to Store Settings) */}
      <header className="topbar">
        <div className="topbar-inner store-topbar-single">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span className="brand-title" style={{ whiteSpace: 'nowrap' }}>Vizha</span>
            <span style={{ color: 'var(--border)' }}>|</span>
            <span style={{ fontSize: '0.96rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {store.name}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {installPrompt && (
              <button className="btn btn-outline btn-sm" onClick={handleInstallApp} title="Install Vizha App">
                <Download size={13} /> <span className="hide-mobile">Install</span>
              </button>
            )}
            <button className="btn btn-gold btn-sm hide-mobile" onClick={openNewProductModal}>
              <Plus size={15} /> Add Product
            </button>
            <button
              className="btn btn-outline btn-sm"
              title="Copy customer store link"
              onClick={() => {
                navigator.clipboard.writeText(customerStoreUrl);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2000);
              }}
            >
              <Copy size={13} /> <span className="hide-xs">{copiedLink ? 'Copied!' : 'Copy'}</span>
            </button>
            <a
              href={customerStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline btn-sm"
              title="Open customer store"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={13} /> <span className="hide-xs">Open</span>
            </a>
            <button className="btn btn-danger btn-sm" onClick={handleLogout} title="Logout">
              <LogOut size={14} /> <span className="hide-mobile">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <div className="container has-bottom-nav">

      {banner && (
        <div className={`alert ${banner.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {banner.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
          <span>{banner.text}</span>
        </div>
      )}

      <div className="tabs">
        <button className={`tab-btn ${activeTab === 'inventory' ? 'active' : ''}`} onClick={() => setActiveTab('inventory')}>
          <Package size={16} /> Inventory ({products.length})
        </button>
        <button className={`tab-btn ${activeTab === 'book' ? 'active' : ''}`} onClick={() => setActiveTab('book')}>
          <CalendarPlus size={16} /> Book for Customer
          {bookingItems.length > 0 && (
            <span className="badge badge-gold" style={{ marginLeft: 4 }}>{bookingItems.length}</span>
          )}
        </button>
        <button className={`tab-btn ${activeTab === 'returns' ? 'active' : ''}`} onClick={() => setActiveTab('returns')}>
          <BellRing size={16} /> Collect &amp; Delivery
          {activeReturns.totalCount > 0 && (
            <span className="badge badge-red" style={{ marginLeft: 4 }}>{activeReturns.totalCount}</span>
          )}
        </button>
        <button className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`} onClick={() => setActiveTab('history')}>
          <History size={16} /> Booking History ({allBillsCount})
        </button>
        <button className={`tab-btn ${activeTab === 'availability' ? 'active' : ''}`} onClick={() => setActiveTab('availability')}>
          <CalendarCheck size={16} /> Availability Check
        </button>
        <button className={`tab-btn ${activeTab === 'analytics' ? 'active' : ''}`} onClick={() => setActiveTab('analytics')}>
          <BarChart3 size={16} /> Sales Analysis
        </button>
        <button className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`} onClick={() => setActiveTab('settings')}>
          <Settings size={16} /> Store &amp; Invoice Settings
        </button>
      </div>

      {/* TAB 1: INVENTORY */}
      {activeTab === 'inventory' && (
        <div>
          <div className="card" style={{ marginBottom: 14, padding: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'nowrap' }}>
              <input
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '8px 12px',
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  fontSize: '0.86rem'
                }}
                placeholder="Search #code, name, type, color..."
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
              />
              <button
                type="button"
                title="Filter inventory"
                aria-label="Filter inventory"
                className={`btn btn-sm ${
                  invFiltersOpen || invCategory !== 'All' || invColor !== 'All' || invType !== 'All' || invStatus !== 'All'
                    ? 'btn-primary'
                    : 'btn-outline'
                }`}
                style={{ flexShrink: 0, padding: '8px 10px' }}
                onClick={() => setInvFiltersOpen((o) => !o)}
              >
                <SlidersHorizontal size={16} />
                {[invCategory, invColor, invType, invStatus].filter((v) => v !== 'All').length > 0 && (
                  <span
                    style={{
                      background: 'var(--gold)',
                      color: '#fff',
                      borderRadius: 999,
                      padding: '0 5px',
                      fontSize: '0.68rem'
                    }}
                  >
                    {[invCategory, invColor, invType, invStatus].filter((v) => v !== 'All').length}
                  </span>
                )}
              </button>
              <button
                type="button"
                title="Add product"
                aria-label="Add product"
                className="btn btn-gold btn-sm show-mobile-only"
                style={{ flexShrink: 0, padding: '8px 10px' }}
                onClick={openNewProductModal}
              >
                <Plus size={16} />
              </button>
            </div>

            {invFiltersOpen && (
              <div className="inv-filter-drawer">
                {showInvCategoryFilter && (
                  <select value={invCategory} onChange={(e) => setInvCategory(e.target.value)}>
                    <option value="All">All Categories</option>
                    <option value="Dress">Dress</option>
                    <option value="Jewelry">Jewelry</option>
                  </select>
                )}
                <select value={invColor} onChange={(e) => setInvColor(e.target.value)}>
                  {invColorOptions.map((c) => (
                    <option key={c} value={c}>{c === 'All' ? 'All Colors' : c}</option>
                  ))}
                </select>
                <select value={invType} onChange={(e) => setInvType(e.target.value)}>
                  {invTypeOptions.map((t) => (
                    <option key={t} value={t}>{t === 'All' ? 'All Types' : t}</option>
                  ))}
                </select>
                <select value={invStatus} onChange={(e) => setInvStatus(e.target.value)}>
                  <option value="All">All Status</option>
                  <option value="Available">Available</option>
                  <option value="Rented Out">Rented Out</option>
                  <option value="Overdue">Overdue</option>
                  <option value="Unavailable">Unavailable</option>
                </select>
                {(invCategory !== 'All' || invColor !== 'All' || invType !== 'All' || invStatus !== 'All') && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setInvCategory('All');
                      setInvColor('All');
                      setInvType('All');
                      setInvStatus('All');
                    }}
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            )}
          </div>

          {loading ? (
            <div>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
                <span className="badge badge-gold" style={{ padding: '5px 12px', fontSize: '0.76rem' }}>
                  Loading store inventory...
                </span>
              </div>
              <div className="product-grid">
                {[1, 2, 3, 4].map((n) => (
                  <div className="product-card" key={n} aria-hidden="true">
                    <div className="skeleton" style={{ width: '100%', aspectRatio: '1 / 1', borderRadius: 0 }} />
                    <div className="product-body" style={{ gap: 8 }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <div className="skeleton" style={{ width: 42, height: 16, borderRadius: 999 }} />
                        <div className="skeleton" style={{ width: 72, height: 16, borderRadius: 999 }} />
                      </div>
                      <div className="skeleton" style={{ width: '75%', height: 16 }} />
                      <div className="skeleton" style={{ width: '50%', height: 14 }} />
                      <div style={{ display: 'flex', gap: 5, marginTop: 4 }}>
                        <div className="skeleton" style={{ flex: 1, height: 26, borderRadius: 8 }} />
                        <div className="skeleton" style={{ width: 28, height: 26, borderRadius: 8 }} />
                        <div className="skeleton" style={{ width: 28, height: 26, borderRadius: 8 }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 36 }}>
              <p style={{ color: 'var(--ink-muted)', marginTop: 0 }}>No products found. Click <strong>Add Product</strong> to get started.</p>
            </div>
          ) : (
            <div className="product-grid">
              {filteredProducts.map((p) => {
                const live = productLiveStatusMap[p.id];
                const statusBadge = !p.isAvailable
                  ? { label: 'Unavailable', cls: 'badge-red' }
                  : live
                    ? { label: live.label, cls: live.badge }
                    : { label: 'Available', cls: 'badge-green' };
                return (
                <div className="product-card" key={p.id}>
                  <div
                    className="product-img-wrap"
                    style={{ cursor: 'pointer' }}
                    title="Click to view full details"
                    onClick={() => setViewingProduct(p)}
                  >
                    <div className="product-badges">
                      <span className={`badge ${statusBadge.cls}`}>
                        {statusBadge.label}
                      </span>
                      <span className={`badge ${p.priceVisible ? 'badge-gold' : 'badge-neutral'}`}>
                        {p.priceVisible ? <Eye size={12} /> : <EyeOff size={12} />}
                        {p.priceVisible ? 'Price Shown' : 'Price Hidden'}
                      </span>
                    </div>
                    {p.imageUrl ? (
                      <img src={resolveImageUrl(p.imageUrl)} alt={p.name} />
                    ) : (
                      <Sparkles size={40} color="#b48332" />
                    )}
                  </div>
                  <div className="product-body">
                    <div className="product-meta">
                      <div className="product-meta-track">
                        <span className="badge badge-gold">#{p.itemCode}</span>
                        <span className="badge badge-neutral">{p.type}</span>
                        <span className="badge badge-neutral">{p.color}</span>
                      </div>
                    </div>
                    <h3 className="product-title">{p.name}</h3>
                    <div className="product-price">{formatCurrency(p.price)}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                      <MapPin size={14} color="var(--gold)" />
                      <span>Stored at: <strong>{p.storageLocation || 'Unassigned'}</strong></span>
                    </div>

                    <div className="product-actions">
                      <button
                        className={`btn btn-sm product-add-btn ${bookingItems.some((it) => it.productId === p.id) ? 'btn-primary' : 'btn-gold'}`}
                        style={{ flex: '1 1 0', minWidth: 0 }}
                        onClick={() => addProductToCart(p)}
                      >
                        <CalendarPlus size={13} className="hide-mobile" />
                        <span>{bookingItems.some((it) => it.productId === p.id) ? 'Added ✓' : '+ Add'}</span>
                      </button>
                      <button
                        className="btn btn-outline btn-sm hide-mobile"
                        title="View full details"
                        onClick={() => setViewingProduct(p)}
                      >
                        View
                      </button>
                      <button
                        className="btn btn-outline btn-sm product-icon-btn"
                        title="Toggle customer price visibility"
                        onClick={() => handleQuickToggle(p, 'priceVisible')}
                      >
                        {p.priceVisible ? <Eye size={13} /> : <EyeOff size={13} />}
                      </button>
                      <button className="btn btn-outline btn-sm product-icon-btn" title="Edit product" onClick={() => openEditProductModal(p)}>
                        <Pencil size={13} />
                      </button>
                      <button className="btn btn-danger btn-sm product-icon-btn" title="Delete product" onClick={() => handleDeleteProduct(p)}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BOOK FOR CUSTOMER (2-STEP FLOW: 1. CUSTOMER & PRODUCTS -> 2. REVIEW & PAYMENT) */}
      {activeTab === 'book' && (
        <form onSubmit={handleCreateBooking} style={{ maxWidth: 680, margin: '0 auto' }}>
          {/* Step Indicator Bar */}
          <div
            className="card"
            style={{
              padding: 6,
              marginBottom: 12,
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 6
            }}
          >
            <button
              type="button"
              className={`btn btn-sm ${bookingStep === 1 ? 'btn-primary' : 'btn-outline'}`}
              style={{ width: '100%' }}
              onClick={() => setBookingStep(1)}
            >
              1. Customer &amp; Items ({bookingItems.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${bookingStep === 2 ? 'btn-primary' : 'btn-outline'}`}
              style={{ width: '100%' }}
              disabled={bookingItems.length === 0}
              onClick={() => setBookingStep(2)}
            >
              2. Review &amp; Payment
            </button>
          </div>

          {/* STEP 1: CUSTOMER DETAILS, DATES & PRODUCT PICKER */}
          {bookingStep === 1 && (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-grid" style={{ gap: 10 }}>
                <div className="field">
                  <label>Customer Name *</label>
                  <input
                    required
                    placeholder="e.g. Ananya Sharma"
                    value={bookingForm.customerName}
                    onChange={(e) => setBookingForm((prev) => ({ ...prev, customerName: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label>WhatsApp / Phone</label>
                  <input
                    placeholder="9876543210"
                    value={bookingForm.customerPhone}
                    onChange={(e) => setBookingForm((prev) => ({ ...prev, customerPhone: e.target.value }))}
                  />
                </div>
              </div>

              {/* Compact Date Row */}
              <div style={{ background: 'var(--surface-soft)', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--ink-muted)' }}>Function Date *</label>
                    <input
                      type="date"
                      required
                      style={{ padding: '6px 9px', borderRadius: 8, border: '1px solid var(--border)', fontSize: '0.84rem' }}
                      value={bookingForm.functionDate}
                      onChange={(e) => handleFunctionDateChange(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ padding: '4px 9px', fontSize: '0.74rem' }}
                    onClick={() =>
                      setBookingForm((prev) => ({
                        ...prev,
                        editDates: !prev.editDates,
                        collectionDate: prev.editDates ? addDays(prev.functionDate, -1) : prev.collectionDate,
                        returnDate: prev.editDates ? addDays(prev.functionDate, 1) : prev.returnDate
                      }))
                    }
                  >
                    {bookingForm.editDates ? 'Reset -1/+1' : 'Edit Dates'}
                  </button>
                </div>

                <div style={{ fontSize: '0.74rem', color: 'var(--gold-dark)', fontWeight: 600, marginTop: 6 }}>
                  Pickup {formatDate(bookingForm.collectionDate)} → Return {formatDate(bookingForm.returnDate)}
                </div>

                {bookingForm.editDates && (
                  <div className="form-grid" style={{ marginTop: 10, gap: 10 }}>
                    <div className="field">
                      <label>Pickup Date</label>
                      <input
                        type="date"
                        required
                        value={bookingForm.collectionDate}
                        onChange={(e) => setBookingForm((prev) => ({ ...prev, collectionDate: e.target.value }))}
                      />
                    </div>
                    <div className="field">
                      <label>Return Date</label>
                      <input
                        type="date"
                        required
                        value={bookingForm.returnDate}
                        onChange={(e) => setBookingForm((prev) => ({ ...prev, returnDate: e.target.value }))}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Searchable Product Dropdown with Images */}
              <div style={{ position: 'relative' }}>
                <div className="field">
                  <label>Add More Products ({bookingItems.length} in cart)</label>
                  <input
                    placeholder="Search #code, name, color..."
                    value={bookingProductSearch}
                    onFocus={() => setBookingPickerOpen(true)}
                    onChange={(e) => {
                      setBookingProductSearch(e.target.value);
                      setBookingPickerOpen(true);
                    }}
                  />
                </div>

                {bookingPickerOpen && (
                  <div
                    style={{
                      marginTop: 6,
                      background: '#fff',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      maxHeight: 220,
                      overflowY: 'auto',
                      padding: 6
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 6px 6px', borderBottom: '1px solid var(--border)', marginBottom: 4 }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                        Tap items to add ({searchableBookingProducts.length})
                      </span>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                        onClick={() => setBookingPickerOpen(false)}
                      >
                        Done
                      </button>
                    </div>
                    {searchableBookingProducts.map((p) => {
                      const isSelected = bookingItems.some((it) => it.productId === p.id);
                      const av = bookingAvailMap[p.id];
                      const isFree = !av || av.availableForDates;
                      return (
                        <div
                          key={p.id}
                          onClick={() => isFree && toggleBookingItem(p)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            padding: '6px 8px',
                            borderRadius: 8,
                            background: isSelected ? 'var(--gold-soft)' : 'transparent',
                            cursor: isFree ? 'pointer' : 'not-allowed',
                            opacity: isFree ? 1 : 0.55
                          }}
                        >
                          <img
                            src={resolveImageUrl(p.imageUrl)}
                            alt={p.name}
                            style={{ width: 34, height: 34, borderRadius: 6, objectFit: 'cover', flexShrink: 0, background: 'var(--surface-soft)' }}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: '0.82rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              <span style={{ color: 'var(--gold-dark)' }}>#{p.itemCode}</span> · {p.name}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>
                              {p.type} · {p.color} · {formatCurrency(p.price)}
                            </div>
                          </div>
                          {!isFree ? (
                            <span className="badge badge-red">Booked</span>
                          ) : isSelected ? (
                            <span className="badge badge-green">Added ✓</span>
                          ) : (
                            <span className="badge badge-neutral">+ Add</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Cart Preview Chips */}
              {bookingItems.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {bookingItems.map((it) => {
                    const p = products.find((prod) => prod.id === it.productId);
                    if (!p) return null;
                    return (
                      <span key={p.id} className="badge badge-gold" style={{ gap: 6, padding: '4px 9px' }}>
                        #{p.itemCode} {p.name}
                        <button
                          type="button"
                          onClick={() => toggleBookingItem(p)}
                          style={{ border: 'none', background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 0, fontWeight: 700 }}
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                className="btn btn-gold"
                style={{ width: '100%', marginTop: 4 }}
                disabled={bookingItems.length === 0 || !bookingForm.customerName.trim()}
                onClick={() => {
                  setBookingPickerOpen(false);
                  setBookingStep(2);
                }}
              >
                Next: Review Items &amp; Payment ({bookingItems.length}) →
              </button>
            </div>
          )}

          {/* STEP 2: SELECTED PRODUCTS LIST, DISCOUNT, ADVANCE & CONFIRM */}
          {bookingStep === 2 && (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem' }}>
                <div>
                  <strong>{bookingForm.customerName}</strong>
                  {bookingForm.customerPhone && (
                    <span style={{ color: 'var(--ink-muted)', marginLeft: 6 }}>({bookingForm.customerPhone})</span>
                  )}
                </div>
                <span className="badge badge-gold">{formatDate(bookingForm.functionDate)}</span>
              </div>

              {/* Selected Items with Editable Prices */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
                  Selected Products ({bookingItems.length})
                </div>
                {bookingItems.map((it) => {
                  const p = products.find((prod) => prod.id === it.productId);
                  if (!p) return null;
                  const av = bookingAvailMap[p.id];
                  const conflict = av && !av.availableForDates;
                  return (
                    <div
                      key={p.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '7px 9px',
                        borderRadius: 9,
                        background: conflict ? 'var(--danger-soft)' : 'var(--surface-soft)'
                      }}
                    >
                      <img
                        src={resolveImageUrl(p.imageUrl)}
                        alt={p.name}
                        style={{ width: 36, height: 36, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.84rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          #{p.itemCode} · {p.name}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>{p.type} · {p.color}</div>
                        {conflict && <div style={{ fontSize: '0.7rem', color: 'var(--danger)', fontWeight: 600 }}>Booked on these dates</div>}
                      </div>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        required
                        title="Rental price (editing updates inventory)"
                        style={{ width: 82, padding: '5px 7px', borderRadius: 7, border: '1px solid var(--border)', fontSize: '0.84rem' }}
                        value={it.price}
                        onChange={(e) => updateBookingItemPrice(p.id, e.target.value)}
                      />
                      <button type="button" className="btn btn-danger btn-sm" style={{ padding: '5px 7px' }} onClick={() => toggleBookingItem(p)}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Discount, Advance Paid & Notes */}
              <div className="form-grid" style={{ gap: 10 }}>
                <div className="field">
                  <label>Discount</label>
                  <select
                    value={bookingForm.discountType}
                    onChange={(e) => setBookingForm((prev) => ({ ...prev, discountType: e.target.value, discountValue: '' }))}
                  >
                    <option value="none">No Discount</option>
                    <option value="percentage">Percentage (%)</option>
                    <option value="amount">Fixed (₹)</option>
                  </select>
                </div>

                {bookingForm.discountType !== 'none' && (
                  <div className="field">
                    <label>{bookingForm.discountType === 'percentage' ? '%' : '₹ Amount'}</label>
                    <input
                      type="number"
                      min="0"
                      max={bookingForm.discountType === 'percentage' ? '100' : undefined}
                      step="0.01"
                      placeholder="0"
                      value={bookingForm.discountValue}
                      onChange={(e) => setBookingForm((prev) => ({ ...prev, discountValue: e.target.value }))}
                    />
                  </div>
                )}

                <div className="field">
                  <label>Advance Paid Now (₹)</label>
                  <input
                    type="number"
                    min="0"
                    max={pricingPreview.finalPrice || undefined}
                    step="1"
                    placeholder="0 (remaining due at pickup)"
                    value={bookingForm.advancePaid}
                    onChange={(e) => setBookingForm((prev) => ({ ...prev, advancePaid: e.target.value }))}
                  />
                </div>
              </div>

              <div className="field">
                <label>Notes (optional)</label>
                <input
                  placeholder="Alterations, deposit..."
                  value={bookingForm.notes}
                  onChange={(e) => setBookingForm((prev) => ({ ...prev, notes: e.target.value }))}
                />
              </div>

              <div style={{ background: 'var(--gold-soft)', padding: 12, borderRadius: 10, border: '1px solid #ebd5a7', display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                  <span>Subtotal ({bookingItems.length} item{bookingItems.length === 1 ? '' : 's'})</span>
                  <strong>{formatCurrency(pricingPreview.base)}</strong>
                </div>
                {pricingPreview.discountAmount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', color: 'var(--emerald)' }}>
                    <span>Discount</span>
                    <strong>- {formatCurrency(pricingPreview.discountAmount)}</strong>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.04rem', fontWeight: 700, color: 'var(--gold-dark)', borderTop: '1px solid #e2c891', paddingTop: 5 }}>
                  <span>Total Payable</span>
                  <span>{formatCurrency(pricingPreview.finalPrice)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--emerald)' }}>
                  <span>Advance Paid Now</span>
                  <strong>{formatCurrency(pricingPreview.advancePaid)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', fontWeight: 700, color: pricingPreview.balanceDue > 0 ? 'var(--danger)' : 'var(--emerald)' }}>
                  <span>Balance Due at Pickup</span>
                  <span>{formatCurrency(pricingPreview.balanceDue)}</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setBookingStep(1)}>
                  ← Back
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  disabled={
                    submittingBooking ||
                    bookingItems.length === 0 ||
                    pricingPreview.hasUnavailable ||
                    bookingForm.collectionDate > bookingForm.returnDate
                  }
                >
                  <CalendarCheck size={16} />{' '}
                  {submittingBooking ? 'Confirming...' : 'Confirm Booking'}
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      {/* TAB 3: COLLECT & DELIVERY (3-SEGMENT TOP SWITCHER) */}
      {activeTab === 'returns' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* 3-Tab Top Switcher */}
          <div
            className="card"
            style={{
              padding: 6,
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 6
            }}
          >
            <button
              type="button"
              className={`btn btn-sm ${returnsSubTab === 'pickup' ? 'btn-primary' : 'btn-outline'}`}
              style={{ width: '100%', padding: '8px 6px', fontSize: '0.78rem' }}
              onClick={() => setReturnsSubTab('pickup')}
            >
              Delivery ({activeReturns.pendingPickups.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${returnsSubTab === 'today' ? 'btn-primary' : 'btn-outline'}`}
              style={{ width: '100%', padding: '8px 6px', fontSize: '0.78rem' }}
              onClick={() => setReturnsSubTab('today')}
            >
              Today ({activeReturns.dueToday.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${returnsSubTab === 'overdue' ? 'btn-danger' : 'btn-outline'}`}
              style={{
                width: '100%',
                padding: '8px 6px',
                fontSize: '0.78rem',
                ...(returnsSubTab === 'overdue' ? { background: 'var(--danger)', color: '#fff', borderColor: 'var(--danger)' } : {})
              }}
              onClick={() => setReturnsSubTab('overdue')}
            >
              Overdue ({activeReturns.overdue.length})
            </button>
          </div>

          {/* 1. Delivery / Ready for Pickup */}
          {returnsSubTab === 'pickup' && (
          <div className="card" style={{ padding: 14 }}>
            <h3 style={{ margin: '0 0 10px', fontSize: '1.02rem', display: 'flex', alignItems: 'center', gap: 7 }}>
              <Package size={17} color="var(--gold)" /> Ready for Delivery ({activeReturns.pendingPickups.length})
            </h3>
            {activeReturns.pendingPickups.length === 0 ? (
              <p style={{ color: 'var(--ink-muted)', marginBottom: 0 }}>No pending pickups scheduled for today.</p>
            ) : (
              <div className="table-wrap">
                <table className="responsive-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Items</th>
                      <th>Pickup Date</th>
                      <th>Payment</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeReturns.pendingPickups.map((bill) => (
                      <tr key={bill.key}>
                        <td data-label="Customer">
                          <div>
                            <strong>{bill.customerName}</strong>
                            <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{bill.customerPhone || 'No phone'}</div>
                          </div>
                        </td>
                        <td data-label="Items">
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {bill.items.map((it) => (
                              <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <img
                                  src={resolveImageUrl(it.productImageUrl)}
                                  alt={it.productName}
                                  style={{ width: 30, height: 30, borderRadius: 6, objectFit: 'cover', flexShrink: 0, background: 'var(--surface-soft)' }}
                                />
                                <strong>{it.productName}</strong>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td data-label="Pickup Date"><strong>{formatDate(bill.collectionDate)}</strong></td>
                        <td data-label="Balance Due">
                          <div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--emerald)' }}>Paid: {formatCurrency(bill.totalAdvance)}</div>
                            {bill.totalBalance > 0 ? (
                              <strong style={{ color: 'var(--danger)' }}>Due: {formatCurrency(bill.totalBalance)}</strong>
                            ) : (
                              <span className="badge badge-green">Paid in Full</span>
                            )}
                          </div>
                        </td>
                        <td data-label="">
                          <button
                            className="btn btn-gold btn-sm"
                            style={{ width: '100%' }}
                            onClick={() => setPickupBillModal(bill)}
                          >
                            Pickup
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          )}

          {/* 2. Overdue Returns */}
          {returnsSubTab === 'overdue' && (
          <div className="card" style={{ padding: 14, borderColor: activeReturns.overdue.length ? '#fecdca' : undefined }}>
            <h3 style={{ margin: '0 0 10px', fontSize: '1.02rem', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: 7 }}>
              <AlertTriangle size={17} /> Overdue Returns ({activeReturns.overdue.length})
            </h3>
            {activeReturns.overdue.length === 0 ? (
              <p style={{ color: 'var(--ink-muted)', marginBottom: 0 }}>No overdue returns.</p>
            ) : (
              <div className="table-wrap">
                <table className="responsive-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Product</th>
                      <th>Return Date</th>
                      <th>Overdue By</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeReturns.overdue.map((bill) => {
                      const lateDays = daysBetween(bill.returnDate, today);
                      return (
                        <tr key={bill.key}>
                          <td data-label="Customer">
                            <div>
                              <strong>{bill.customerName}</strong>
                              <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{bill.customerPhone || 'No phone'}</div>
                            </div>
                          </td>
                          <td data-label="Items">
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                              {bill.items.map((it) => (
                                <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                  <img
                                    src={resolveImageUrl(it.productImageUrl)}
                                    alt={it.productName}
                                    style={{ width: 30, height: 30, borderRadius: 6, objectFit: 'cover', flexShrink: 0, background: 'var(--surface-soft)' }}
                                  />
                                  <strong>{it.productName}</strong>
                                </div>
                              ))}
                            </div>
                          </td>
                          <td data-label="Return Date"><strong style={{ color: 'var(--danger)' }}>{formatDate(bill.returnDate)}</strong></td>
                          <td data-label="Overdue"><span className="badge badge-red">{lateDays} day{lateDays === 1 ? '' : 's'} late</span></td>
                          <td data-label="">
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'nowrap', width: '100%' }}>
                              <a
                                href={buildBillReminderUrl(bill, true)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-sm"
                                style={{ flex: 1, background: '#16a34a', color: '#fff', textDecoration: 'none' }}
                              >
                                <MessageCircle size={14} /> Remind
                              </a>
                              <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => handleBillStatusChange(bill, 'Returned')}>
                                Mark Returned
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          )}

          {/* 3. Today's Returns */}
          {returnsSubTab === 'today' && (
          <div className="card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <h3 style={{ margin: 0, fontSize: '1.02rem', display: 'flex', alignItems: 'center', gap: 7 }}>
                <BellRing size={17} color="var(--gold)" /> Today&apos;s Returns ({activeReturns.dueToday.length})
              </h3>
              <span className="badge badge-neutral">{formatDate(today)}</span>
            </div>
            {activeReturns.dueToday.length === 0 ? (
              <p style={{ color: 'var(--ink-muted)', marginBottom: 0 }}>No items scheduled for return today.</p>
            ) : (
              <div className="table-wrap">
                <table className="responsive-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Product</th>
                      <th>Function Date</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeReturns.dueToday.map((bill) => (
                      <tr key={bill.key}>
                        <td data-label="Customer">
                          <div>
                            <strong>{bill.customerName}</strong>
                            <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{bill.customerPhone || 'No phone'}</div>
                          </div>
                        </td>
                        <td data-label="Items">
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {bill.items.map((it) => (
                              <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <img
                                  src={resolveImageUrl(it.productImageUrl)}
                                  alt={it.productName}
                                  style={{ width: 30, height: 30, borderRadius: 6, objectFit: 'cover', flexShrink: 0, background: 'var(--surface-soft)' }}
                                />
                                <strong>{it.productName}</strong>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td data-label="Function Date">{formatDate(bill.functionDate)}</td>
                        <td data-label="Status"><span className="badge badge-gold">{bill.status}</span></td>
                        <td data-label="">
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'nowrap', width: '100%' }}>
                            <a
                              href={buildBillReminderUrl(bill, false)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-sm"
                              style={{ flex: 1, background: '#16a34a', color: '#fff', textDecoration: 'none' }}
                            >
                              <MessageCircle size={14} /> Remind
                            </a>
                            <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => handleBillStatusChange(bill, 'Returned')}>
                              Mark Returned
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          )}
        </div>
      )}

      {/* TAB 4: BOOKING HISTORY */}
      {activeTab === 'history' && (
        <div className="card" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Booking History</h2>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'nowrap', flex: '1 1 240px', maxWidth: 420 }}>
              <input
                style={{ flex: 1, minWidth: 0, padding: '7px 10px', borderRadius: 9, border: '1px solid var(--border)', fontSize: '0.82rem' }}
                placeholder="Search customer or product..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
              />
              <select
                style={{ padding: '7px 8px', borderRadius: 9, border: '1px solid var(--border)', fontSize: '0.8rem', flexShrink: 0 }}
                value={historyStatus}
                onChange={(e) => setHistoryStatus(e.target.value)}
              >
                <option value="All">All</option>
                <option value="Booked">Booked</option>
                <option value="Picked Up">Picked Up</option>
                <option value="Returned">Returned</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {filteredBills.length === 0 ? (
            <p style={{ color: 'var(--ink-muted)' }}>No bookings recorded yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="responsive-table">
                <thead>
                  <tr>
                    <th>Bill &amp; Customer</th>
                    <th>Items &amp; Storage</th>
                    <th>Function Date</th>
                    <th>Pickup → Return</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBills.map((bill) => (
                    <tr key={bill.key}>
                      <td data-label={`#${bill.id}`}>
                        <div>
                          <span className="badge badge-gold hide-mobile" style={{ marginRight: 6 }}>#{bill.id}</span>
                          <strong>{bill.customerName}</strong>
                          <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>{bill.customerPhone || '-'}</div>
                        </div>
                      </td>
                      <td data-label="Items">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {bill.items.map((it) => (
                            <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <img
                                src={resolveImageUrl(it.productImageUrl)}
                                alt={it.productName}
                                style={{ width: 30, height: 30, borderRadius: 6, objectFit: 'cover', flexShrink: 0, background: 'var(--surface-soft)' }}
                              />
                              <div style={{ textAlign: 'left' }}>
                                <strong>{it.productName}</strong>
                                <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                                  {it.productType} · {it.productStorageLocation || 'Unassigned'}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td data-label="Function Date"><strong>{formatDate(bill.functionDate)}</strong></td>
                      <td data-label="Pickup → Return" style={{ whiteSpace: 'nowrap', fontSize: '0.76rem' }}>
                        {formatDate(bill.collectionDate)} → {formatDate(bill.returnDate)}
                      </td>
                      <td data-label="Payment">
                        <div>
                          <strong>{formatCurrency(bill.totalFinal)}</strong>
                          <div style={{ fontSize: '0.72rem', color: 'var(--emerald)' }}>
                            Paid: {formatCurrency(bill.totalAdvance)}
                          </div>
                          {bill.totalBalance > 0 ? (
                            <div style={{ fontSize: '0.72rem', color: 'var(--danger)', fontWeight: 700 }}>
                              Due: {formatCurrency(bill.totalBalance)}
                            </div>
                          ) : (
                            <div style={{ fontSize: '0.7rem', color: 'var(--emerald)', fontWeight: 600 }}>Paid in Full</div>
                          )}
                        </div>
                      </td>
                      <td data-label="Status">
                        <select
                          value={bill.status === 'Confirmed' ? 'Booked' : bill.status === 'Collected' ? 'Picked Up' : bill.status}
                          onChange={(e) => {
                            const next = e.target.value;
                            handleBillStatusChange(bill, next, next === 'Picked Up' ? { collectRemaining: true } : {});
                          }}
                          style={{ padding: '5px 8px', borderRadius: 8, border: '1px solid var(--border)', fontWeight: 600, fontSize: '0.8rem' }}
                        >
                          <option value="Booked">Booked</option>
                          <option value="Picked Up">Picked Up</option>
                          <option value="Returned">Returned</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td data-label="">
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'nowrap', width: '100%' }}>
                          {(bill.status === 'Booked' || bill.status === 'Confirmed') && (
                            <button
                              className="btn btn-gold btn-sm"
                              style={{ flex: 1 }}
                              onClick={() => setPickupBillModal(bill)}
                            >
                              Pickup
                            </button>
                          )}
                          <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setInvoiceBooking(bill.items)}>
                            <FileText size={14} /> Invoice
                          </button>
                          <button className="btn btn-danger btn-sm" style={{ flexShrink: 0 }} onClick={() => handleDeleteBill(bill)}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: AVAILABILITY CHECKER */}
      {activeTab === 'availability' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, marginBottom: 18 }}>
            <h2 style={{ margin: 0 }}>Availability Checker</h2>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className={`btn btn-sm ${availMode === 'functionDate' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setAvailMode('functionDate')}
              >
                By Function Date
              </button>
              <button
                className={`btn btn-sm ${availMode === 'customRange' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setAvailMode('customRange')}
              >
                Custom Range
              </button>
            </div>
          </div>

          <div className="form-grid" style={{ marginBottom: 20 }}>
            {availMode === 'functionDate' ? (
              <div className="field">
                <label>Function Date (Checks {addDays(availDate, -1)} to {addDays(availDate, 1)})</label>
                <input type="date" value={availDate} onChange={(e) => setAvailDate(e.target.value)} />
              </div>
            ) : (
              <>
                <div className="field">
                  <label>Start Date (Collection)</label>
                  <input type="date" value={availStart} onChange={(e) => setAvailStart(e.target.value)} />
                </div>
                <div className="field">
                  <label>End Date (Return)</label>
                  <input type="date" value={availEnd} onChange={(e) => setAvailEnd(e.target.value)} />
                </div>
              </>
            )}
          </div>

          {availResult && (
            <div className="table-wrap">
              <table className="responsive-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category / Color</th>
                    <th>Storage</th>
                    <th>Price</th>
                    <th>Status ({availResult.startDate} → {availResult.endDate})</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {availResult.items.map((item) => (
                    <tr key={item.id}>
                      <td data-label="Product">
                        <div>
                          <span className="badge badge-gold" style={{ marginRight: 6 }}>#{item.itemCode}</span>
                          <strong>{item.name}</strong>
                        </div>
                      </td>
                      <td data-label="Type">{item.type} · {item.color}</td>
                      <td data-label="Storage">{item.storageLocation || '-'}</td>
                      <td data-label="Price"><strong>{formatCurrency(item.price)}</strong></td>
                      <td data-label="Status">
                        {item.availableForDates ? (
                          <span className="badge badge-green">Available</span>
                        ) : item.conflictingBooking ? (
                          <span className="badge badge-red" style={{ whiteSpace: 'normal', textAlign: 'right' }}>
                            Booked ({item.conflictingBooking.collectionDate} → {item.conflictingBooking.returnDate} · {item.conflictingBooking.customerName})
                          </span>
                        ) : (
                          <span className="badge badge-neutral">Disabled</span>
                        )}
                      </td>
                      <td data-label="">
                        {item.availableForDates && (
                          <button className="btn btn-gold btn-sm" style={{ width: '100%' }} onClick={() => startBookingForProduct(item)}>
                            Book Now
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: SALES ANALYSIS */}
      {activeTab === 'analytics' && <SalesAnalytics bookings={bookings} />}

      {/* TAB 7: STORE & INVOICE SETTINGS */}
      {activeTab === 'settings' && (
        <div className="card" style={{ maxWidth: 680 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
            <h2 style={{ margin: 0 }}>Store &amp; Invoice Details</h2>
            <span className="badge badge-gold">Store ID: {store.storeLoginId.toUpperCase()}</span>
          </div>
          <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label>Store Name *</label>
              <input
                required
                value={settingsForm.name}
                onChange={(e) => setSettingsForm((s) => ({ ...s, name: e.target.value }))}
              />
            </div>
            <div className="field">
              <label>Store Address</label>
              <input
                placeholder="Shop No, Street, City"
                value={settingsForm.address}
                onChange={(e) => setSettingsForm((s) => ({ ...s, address: e.target.value }))}
              />
            </div>
            <div className="form-grid">
              <div className="field">
                <label>GSTIN</label>
                <input
                  placeholder="22AAAAA0000A1Z5"
                  value={settingsForm.gstin}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, gstin: e.target.value }))}
                />
              </div>
              <div className="field">
                <label>10-Digit Store Phone *</label>
                <input
                  type="tel"
                  required
                  inputMode="numeric"
                  maxLength={10}
                  pattern="[0-9]{10}"
                  placeholder="9876543210"
                  value={settingsForm.phone}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))
                  }
                />
              </div>
            </div>
            <div className="field">
              <label>Invoice Footer / Terms / Additional Details</label>
              <textarea
                rows={3}
                placeholder="Any terms, deposit note, or extra details to print on invoices..."
                value={settingsForm.description}
                onChange={(e) => setSettingsForm((s) => ({ ...s, description: e.target.value }))}
              />
            </div>
            <div>
              <button type="submit" className="btn btn-primary" disabled={savingSettings}>
                {savingSettings ? 'Saving...' : 'Save Store Details'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD / EDIT PRODUCT MODAL (no description field) */}
      {editingProduct !== null && (
        <div className="modal-backdrop" onClick={() => setEditingProduct(null)}>
          <div className="modal" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingProduct.id ? 'Edit Product' : 'Add New Product'}</h2>
              <button className="btn btn-outline btn-sm" onClick={() => setEditingProduct(null)}>Close</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSaveProduct} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="form-grid">
                  <div className="field">
                    <label>Product Name *</label>
                    <input
                      required
                      placeholder="e.g. Royal Kundan Necklace"
                      value={productForm.name}
                      onChange={(e) => setProductForm((p) => ({ ...p, name: e.target.value }))}
                    />
                  </div>
                  <div className="field">
                    <label>Category *</label>
                    <select
                      value={productForm.category}
                      onChange={(e) => {
                        const nextCat = e.target.value;
                        const defaultType = TYPES_BY_CATEGORY[nextCat]?.[0] || '';
                        setProductForm((p) => ({ ...p, category: nextCat, type: defaultType }));
                      }}
                    >
                      <option value="Dress">Dress</option>
                      <option value="Jewelry">Jewelry</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Type ({productForm.category}) *</label>
                    {addingType ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          autoFocus
                          placeholder={`New ${productForm.category.toLowerCase()} type...`}
                          value={newTypeInput}
                          onChange={(e) => setNewTypeInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveNewType();
                            }
                          }}
                          style={{ flex: 1 }}
                        />
                        <button type="button" className="btn btn-gold btn-sm" onClick={handleSaveNewType}>
                          Add
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            setAddingType(false);
                            setNewTypeInput('');
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <select
                          required
                          style={{ flex: 1 }}
                          value={productForm.type}
                          onChange={(e) => {
                            if (e.target.value === '__add_new_type__') {
                              setAddingType(true);
                            } else {
                              setProductForm((p) => ({ ...p, type: e.target.value }));
                            }
                          }}
                        >
                          {availableTypesForCategory.map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                          <option value="__add_new_type__">+ Add New Type...</option>
                        </select>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          title="Add a new type"
                          onClick={() => setAddingType(true)}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="field">
                    <label>Color *</label>
                    {addingColor ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          autoFocus
                          placeholder="Enter new color name..."
                          value={newColorInput}
                          onChange={(e) => setNewColorInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveNewColor();
                            }
                          }}
                          style={{ flex: 1 }}
                        />
                        <button type="button" className="btn btn-gold btn-sm" onClick={handleSaveNewColor}>
                          Add
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            setAddingColor(false);
                            setNewColorInput('');
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <select
                          required
                          style={{ flex: 1 }}
                          value={productForm.color}
                          onChange={(e) => {
                            if (e.target.value === '__add_new__') {
                              setAddingColor(true);
                            } else {
                              setProductForm((p) => ({ ...p, color: e.target.value }));
                            }
                          }}
                        >
                          {availableColors.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                          <option value="__add_new__">+ Add New Color...</option>
                        </select>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          title="Add a new color"
                          onClick={() => setAddingColor(true)}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="field">
                    <label>Rental Price (₹) *</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={productForm.price}
                      onChange={(e) => setProductForm((p) => ({ ...p, price: e.target.value }))}
                    />
                  </div>
                  <div className="field">
                    <label>Storage Location (Where Stored)</label>
                    <input
                      placeholder="e.g. Rack B - Section 04 / Vault A"
                      value={productForm.storageLocation}
                      onChange={(e) => setProductForm((p) => ({ ...p, storageLocation: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="form-grid">
                  <label className="toggle-row">
                    <input
                      type="checkbox"
                      checked={productForm.priceVisible}
                      onChange={(e) => setProductForm((p) => ({ ...p, priceVisible: e.target.checked }))}
                    />
                    <span>Show Price to Customers</span>
                  </label>
                  <label className="toggle-row">
                    <input
                      type="checkbox"
                      checked={productForm.isAvailable}
                      onChange={(e) => setProductForm((p) => ({ ...p, isAvailable: e.target.checked }))}
                    />
                    <span>Product Active &amp; Available</span>
                  </label>
                </div>

                <div className="form-grid">
                  <div className="field">
                    <label>Upload Product Image (1:1 Square Crop)</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        if (file) {
                          setCropFile(file);
                          e.target.value = '';
                        }
                      }}
                    />
                  </div>
                  <div className="field">
                    <label>Or Image URL</label>
                    <input
                      placeholder="https://... or /uploads/..."
                      value={productForm.imageUrl}
                      onChange={(e) => {
                        setProductForm((p) => ({ ...p, imageUrl: e.target.value }));
                        if (!imageFile) setImagePreview(resolveImageUrl(e.target.value));
                      }}
                    />
                  </div>
                </div>

                {imagePreview && (
                  <div style={{ textAlign: 'center', background: 'var(--surface-soft)', padding: 12, borderRadius: 10 }}>
                    <img src={imagePreview} alt="Preview" style={{ maxHeight: 140, objectFit: 'contain' }} />
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                  <button type="button" className="btn btn-outline" onClick={() => setEditingProduct(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingProduct}>
                    {savingProduct ? 'Saving...' : editingProduct.id ? 'Save Changes' : 'Add Product'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* PRODUCT DETAIL POPUP MODAL */}
      {viewingProduct && (
        <ProductDetailModal
          product={viewingProduct}
          isAdmin={true}
          store={store}
          onClose={() => setViewingProduct(null)}
          onBook={(p) => startBookingForProduct(p)}
          onEdit={(p) => openEditProductModal(p)}
        />
      )}

      {/* PICKUP & HANDOVER MODAL (SHOWS STORAGE LOCATION + DELIVER BUTTON) */}
      {pickupBillModal && (
        <div className="modal-backdrop" onClick={() => setPickupBillModal(null)}>
          <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 style={{ fontSize: '1.06rem' }}>Pickup &amp; Handover - #{pickupBillModal.id}</h2>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setPickupBillModal(null)}>
                Close
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem' }}>
                <div>
                  <strong>{pickupBillModal.customerName}</strong>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{pickupBillModal.customerPhone || '-'}</div>
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                  Function: <strong>{formatDate(pickupBillModal.functionDate)}</strong>
                </div>
              </div>

              {/* Items with Storage Locations */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
                  Fetch Items from Storage ({pickupBillModal.items.length})
                </div>
                {pickupBillModal.items.map((it) => {
                  const prod = products.find((p) => p.id === it.productId);
                  const loc = prod?.storageLocation || it.productStorageLocation || 'Unassigned';
                  return (
                    <div
                      key={it.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '8px 10px',
                        borderRadius: 10,
                        background: 'var(--surface-soft)',
                        border: '1px solid var(--border)'
                      }}
                    >
                      <img
                        src={resolveImageUrl(it.productImageUrl)}
                        alt={it.productName}
                        style={{ width: 40, height: 40, borderRadius: 7, objectFit: 'cover', flexShrink: 0 }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{it.productName}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                          {it.productType} · {it.productColor}
                        </div>
                      </div>
                      <span className="badge badge-gold" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <MapPin size={12} /> {loc}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Payment Summary */}
              <div
                style={{
                  background: 'var(--gold-soft)',
                  border: '1px solid #e7d1a3',
                  borderRadius: 10,
                  padding: '10px 12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.86rem'
                }}
              >
                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                    Total: {formatCurrency(pickupBillModal.totalFinal)} · Paid: {formatCurrency(pickupBillModal.totalAdvance)}
                  </div>
                  <strong style={{ color: pickupBillModal.totalBalance > 0 ? 'var(--danger)' : 'var(--emerald)' }}>
                    {pickupBillModal.totalBalance > 0
                      ? `Collect Balance: ${formatCurrency(pickupBillModal.totalBalance)}`
                      : 'Paid in Full'}
                  </strong>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setPickupBillModal(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-gold"
                  disabled={savingPickup}
                  onClick={handleConfirmDeliverPickup}
                >
                  {savingPickup
                    ? 'Delivering...'
                    : pickupBillModal.totalBalance > 0
                      ? `Deliver & Collect ${formatCurrency(pickupBillModal.totalBalance)}`
                      : 'Deliver Items'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RETURN STORAGE LOCATION MODAL */}
      {returnBillModal && (
        <div className="modal-backdrop" onClick={() => setReturnBillModal(null)}>
          <div className="modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 style={{ fontSize: '1.08rem' }}>Confirm Return &amp; Storage</h2>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setReturnBillModal(null)}>
                Close
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleConfirmReturnWithStorage} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                  Enter or confirm the new storage location for each returned item from <strong>{returnBillModal.bill.customerName}</strong>:
                </div>

                {returnBillModal.bill.items.map((it) => (
                  <div
                    key={it.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: 'var(--surface-soft)',
                      border: '1px solid var(--border)'
                    }}
                  >
                    <img
                      src={resolveImageUrl(it.productImageUrl)}
                      alt={it.productName}
                      style={{ width: 38, height: 38, borderRadius: 7, objectFit: 'cover', flexShrink: 0 }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.84rem', marginBottom: 4 }}>{it.productName}</div>
                      <input
                        required
                        placeholder="e.g. Rack B - 04 / Vault A"
                        style={{
                          width: '100%',
                          padding: '6px 9px',
                          borderRadius: 8,
                          border: '1px solid var(--border)',
                          background: '#fff',
                          fontSize: '0.82rem'
                        }}
                        value={returnBillModal.storageByProductId[it.productId] || ''}
                        onChange={(e) =>
                          setReturnBillModal((prev) => ({
                            ...prev,
                            storageByProductId: {
                              ...prev.storageByProductId,
                              [it.productId]: e.target.value
                            }
                          }))
                        }
                      />
                    </div>
                  </div>
                ))}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                  <button type="button" className="btn btn-outline" onClick={() => setReturnBillModal(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-gold" disabled={savingReturn}>
                    {savingReturn ? 'Saving...' : 'Confirm Return & Update Storage'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* INVOICE MODAL */}
      {invoiceBooking && (
        <InvoiceModal
          store={store}
          booking={Array.isArray(invoiceBooking) ? null : invoiceBooking}
          bookings={Array.isArray(invoiceBooking) ? invoiceBooking : null}
          onClose={() => setInvoiceBooking(null)}
        />
      )}

      {/* 1:1 SQUARE IMAGE CROPPER MODAL */}
      {cropFile && (
        <SquareImageCropper
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onCropped={(croppedFile, previewUrl) => {
            setImageFile(croppedFile);
            setImagePreview(previewUrl);
            setCropFile(null);
          }}
        />
      )}
      </div>

      {/* Mobile "More" Quick Menu Sheet */}
      {mobileMoreOpen && (
        <>
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 54, background: 'rgba(20,16,14,0.35)' }}
            onClick={() => setMobileMoreOpen(false)}
          />
          <div className="mobile-more-sheet">
            <button
              type="button"
              className={`mobile-more-item ${activeTab === 'availability' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('availability');
                setMobileMoreOpen(false);
              }}
            >
              <CalendarCheck size={18} /> Availability Check
            </button>
            <button
              type="button"
              className={`mobile-more-item ${activeTab === 'analytics' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('analytics');
                setMobileMoreOpen(false);
              }}
            >
              <BarChart3 size={18} /> Sales Analysis
            </button>
            <button
              type="button"
              className={`mobile-more-item ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('settings');
                setMobileMoreOpen(false);
              }}
            >
              <Settings size={18} /> Store &amp; Invoice Settings
            </button>
          </div>
        </>
      )}

      {/* Floating Round Cart Button (opens Cart Popup) */}
      {bookingItems.length > 0 && activeTab !== 'book' && (
        <button
          type="button"
          className="floating-cart-btn"
          title={`View Cart (${bookingItems.length} items)`}
          aria-label={`View Cart (${bookingItems.length} items)`}
          onClick={() => setOwnerCartOpen(true)}
        >
          <ShoppingCart size={22} />
          <span className="floating-cart-badge">{bookingItems.length}</span>
        </button>
      )}

      {/* OWNER BOOKING CART POPUP MODAL */}
      {ownerCartOpen && (
        <div className="modal-backdrop" onClick={() => setOwnerCartOpen(false)}>
          <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 7 }}>
                <ShoppingCart size={17} color="var(--gold)" /> Booking Cart ({bookingItems.length})
              </h2>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setOwnerCartOpen(false)}>
                Close
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {bookingForm.customerName && (
                <div style={{ background: 'var(--gold-soft)', border: '1px solid #e7d1a3', borderRadius: 9, padding: '8px 10px', fontSize: '0.8rem' }}>
                  <strong>{bookingForm.customerName}</strong>
                  {bookingForm.customerPhone && <span> · {bookingForm.customerPhone}</span>}
                  <div style={{ fontSize: '0.74rem', color: 'var(--gold-dark)', marginTop: 2 }}>
                    Function: {formatDate(bookingForm.functionDate)} ({formatDate(bookingForm.collectionDate)} → {formatDate(bookingForm.returnDate)})
                  </div>
                </div>
              )}

              {bookingItems.length === 0 ? (
                <p style={{ color: 'var(--ink-muted)', margin: 0 }}>Your booking cart is empty.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto' }}>
                  {bookingItems.map((it) => {
                    const p = products.find((prod) => prod.id === it.productId);
                    if (!p) return null;
                    return (
                      <div
                        key={p.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '6px 8px',
                          borderRadius: 9,
                          background: 'var(--surface-soft)'
                        }}
                      >
                        <img
                          src={resolveImageUrl(p.imageUrl)}
                          alt={p.name}
                          style={{ width: 36, height: 36, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '0.84rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            #{p.itemCode} {p.name}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                            {p.type} · {formatCurrency(it.price)}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          style={{ padding: '4px 6px' }}
                          onClick={() => toggleBookingItem(p)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                <span style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>Subtotal</span>
                <strong style={{ fontSize: '1.08rem', color: 'var(--gold-dark)' }}>{formatCurrency(pricingPreview.base)}</strong>
              </div>

              <button
                type="button"
                className="btn btn-gold"
                style={{ width: '100%' }}
                disabled={bookingItems.length === 0}
                onClick={() => {
                  setOwnerCartOpen(false);
                  setBookingStep(1);
                  setActiveTab('book');
                }}
              >
                <CalendarPlus size={16} /> Book Now ({bookingItems.length} item{bookingItems.length === 1 ? '' : 's'})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'inventory' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('inventory');
            setMobileMoreOpen(false);
          }}
        >
          <Package size={19} />
          <span>Inventory</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'book' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('book');
            setMobileMoreOpen(false);
          }}
        >
          <CalendarPlus size={19} />
          <span>Book</span>
          {bookingItems.length > 0 && (
            <span className="mobile-nav-badge" style={{ background: 'var(--gold)' }}>{bookingItems.length}</span>
          )}
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'returns' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('returns');
            setMobileMoreOpen(false);
          }}
        >
          <BellRing size={19} />
          <span>Deliver</span>
          {activeReturns.totalCount > 0 && (
            <span className="mobile-nav-badge">{activeReturns.totalCount}</span>
          )}
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('history');
            setMobileMoreOpen(false);
          }}
        >
          <History size={19} />
          <span>History</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${['availability', 'analytics', 'settings'].includes(activeTab) || mobileMoreOpen ? 'active' : ''}`}
          onClick={() => setMobileMoreOpen((o) => !o)}
        >
          <BarChart3 size={19} />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
