import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Calendar, Sparkles, Search, CheckCircle2, Tag, MapPin, Phone, SlidersHorizontal } from 'lucide-react';
import { addDays, todayStr, formatDate, formatCurrency, resolveImageUrl, fetchProducts, fetchStoreByHash } from '../api.js';
import ProductDetailModal from '../components/ProductDetailModal.jsx';
import VirtualTryOnModal from '../components/VirtualTryOnModal.jsx';

export default function CustomerPage() {
  const { storeHash } = useParams();
  const [store, setStore] = useState(null);
  const [storeError, setStoreError] = useState('');

  const [dateMode, setDateMode] = useState('single'); // 'single' | 'range'
  const [requiredDate, setRequiredDate] = useState(addDays(todayStr(), 3));
  const [rangeStart, setRangeStart] = useState(addDays(todayStr(), 2));
  const [rangeEnd, setRangeEnd] = useState(addDays(todayStr(), 4));
  const [products, setProducts] = useState([]);
  const [windowInfo, setWindowInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [category, setCategory] = useState('All');
  const [colorFilter, setColorFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [viewingProduct, setViewingProduct] = useState(null);
  const [showTryOn, setShowTryOn] = useState(false);

  useEffect(() => {
    if (!storeHash) return;
    let cancelled = false;
    setStoreError('');
    fetchStoreByHash(storeHash)
      .then((res) => {
        if (!cancelled) setStore(res.store);
      })
      .catch((err) => {
        if (!cancelled) setStoreError(err.message || 'Store not found');
      });
    return () => {
      cancelled = true;
    };
  }, [storeHash]);

  useEffect(() => {
    if (!storeHash) return;
    if (dateMode === 'single' && !requiredDate) return;
    if (dateMode === 'range' && (!rangeStart || !rangeEnd || rangeStart > rangeEnd)) return;

    let cancelled = false;
    setLoading(true);
    setError('');
    const params =
      dateMode === 'single'
        ? { storeHash, date: requiredDate, customerView: 'true', availableOnly: 'true' }
        : { storeHash, startDate: rangeStart, endDate: rangeEnd, customerView: 'true', availableOnly: 'true' };

    fetchProducts(params)
      .then((res) => {
        if (!cancelled) {
          setProducts(res.items || []);
          setWindowInfo(res.window || null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [storeHash, dateMode, requiredDate, rangeStart, rangeEnd]);

  const hasDress = useMemo(() => products.some((p) => p.category === 'Dress'), [products]);
  const hasJewelry = useMemo(() => products.some((p) => p.category === 'Jewelry'), [products]);
  const showCategoryFilter = hasDress && hasJewelry;

  const colorOptions = useMemo(() => {
    const set = new Set(products.map((p) => p.color).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [products]);

  const typeOptions = useMemo(() => {
    const scoped = category === 'All' ? products : products.filter((p) => p.category === category);
    const set = new Set(scoped.map((p) => p.type).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [products, category]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (colorFilter !== 'All' && p.color !== colorFilter) return false;
      if (typeFilter !== 'All' && p.type !== typeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          (p.itemCode && p.itemCode.toLowerCase().includes(q)) ||
          p.name.toLowerCase().includes(q) ||
          p.type.toLowerCase().includes(q) ||
          p.color.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, category, colorFilter, typeFilter, search]);

  if (storeError) {
    return (
      <div className="container" style={{ maxWidth: 620, marginTop: 40 }}>
        <div className="card" style={{ textAlign: 'center', padding: 36 }}>
          <h2 style={{ marginTop: 0 }}>Store Not Found</h2>
          <p style={{ color: 'var(--ink-muted)' }}>{storeError}</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {store && (
        <header className="topbar">
          <div className="topbar-inner">
            <div className="brand">
              <div>
                <div className="brand-title">{store.name}</div>
                <div className="brand-sub" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  {store.address && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={11} /> {store.address}
                    </span>
                  )}
                  {store.phone && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Phone size={11} /> {store.phone}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-gold btn-sm"
              onClick={() => setShowTryOn(true)}
            >
              <Sparkles size={15} /> Virtual Try-On
            </button>
          </div>
        </header>
      )}

      <div className="container">
        {/* Ultra-Compact Date (Function Date or Range) + Search + Filter Bar */}
        <div className="card" style={{ marginBottom: 12, padding: '8px 10px' }}>
          {/* Row 1: Single-Line Segmented Toggle (Day | Range) + Date Input(s) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap', marginBottom: 6 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                height: 34,
                background: 'var(--surface-soft)',
                border: '1px solid var(--border)',
                borderRadius: 9,
                padding: 2,
                flexShrink: 0
              }}
            >
              <button
                type="button"
                style={{
                  height: '100%',
                  border: 'none',
                  borderRadius: 7,
                  padding: '0 9px',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  background: dateMode === 'single' ? 'var(--ink)' : 'transparent',
                  color: dateMode === 'single' ? '#fff' : 'var(--ink-muted)'
                }}
                onClick={() => setDateMode('single')}
              >
                Day
              </button>
              <button
                type="button"
                style={{
                  height: '100%',
                  border: 'none',
                  borderRadius: 7,
                  padding: '0 9px',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  background: dateMode === 'range' ? 'var(--ink)' : 'transparent',
                  color: dateMode === 'range' ? '#fff' : 'var(--ink-muted)'
                }}
                onClick={() => setDateMode('range')}
              >
                Range
              </button>
            </div>

            {dateMode === 'single' ? (
              <input
                type="date"
                min={todayStr()}
                aria-label="Required Function Date"
                title="Required Function Date"
                style={{
                  flex: 1,
                  minWidth: 0,
                  height: 34,
                  padding: '0 8px',
                  borderRadius: 9,
                  border: '1px solid var(--border)',
                  fontSize: '0.8rem',
                  fontFamily: 'inherit',
                  background: 'var(--surface-soft)'
                }}
                value={requiredDate}
                onChange={(e) => setRequiredDate(e.target.value)}
              />
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 1, minWidth: 0 }}>
                <input
                  type="date"
                  min={todayStr()}
                  aria-label="Pickup Date"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: 34,
                    padding: '0 5px',
                    borderRadius: 9,
                    border: '1px solid var(--border)',
                    fontSize: '0.74rem',
                    fontFamily: 'inherit',
                    background: 'var(--surface-soft)'
                  }}
                  value={rangeStart}
                  onChange={(e) => setRangeStart(e.target.value)}
                />
                <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', flexShrink: 0 }}>→</span>
                <input
                  type="date"
                  min={rangeStart || todayStr()}
                  aria-label="Return Date"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: 34,
                    padding: '0 5px',
                    borderRadius: 9,
                    border: '1px solid var(--border)',
                    fontSize: '0.74rem',
                    fontFamily: 'inherit',
                    background: 'var(--surface-soft)'
                  }}
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(e.target.value)}
                />
              </div>
            )}
          </div>

          {dateMode === 'single' && windowInfo && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                width: '100%',
                fontSize: '0.74rem',
                fontWeight: 600,
                color: 'var(--gold-dark)',
                background: 'var(--gold-soft)',
                border: '1px solid #e7d1a3',
                borderRadius: 8,
                padding: '4px 10px',
                marginBottom: 6,
                textAlign: 'center'
              }}
            >
              <Calendar size={12} color="var(--gold)" />
              <span>
                Pickup <strong>{formatDate(windowInfo.startDate)}</strong> → Return <strong>{formatDate(windowInfo.endDate)}</strong>
              </span>
            </div>
          )}

          {/* Row 2: Single-Line Search + Icon-Only Filter Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
              <Search size={13} style={{ position: 'absolute', left: 9, top: 9, color: 'var(--ink-muted)' }} />
              <input
                style={{
                  width: '100%',
                  padding: '6px 9px 6px 28px',
                  borderRadius: 9,
                  border: '1px solid var(--border)',
                  fontSize: '0.82rem'
                }}
                placeholder="Search #code, name, color, type..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <button
              type="button"
              title="Filter products"
              aria-label="Filter products"
              className={`btn btn-sm ${
                filtersOpen || category !== 'All' || colorFilter !== 'All' || typeFilter !== 'All'
                  ? 'btn-primary'
                  : 'btn-outline'
              }`}
              style={{ flexShrink: 0, padding: '6px 9px' }}
              onClick={() => setFiltersOpen((o) => !o)}
            >
              <SlidersHorizontal size={15} />
              {[category, colorFilter, typeFilter].filter((v) => v !== 'All').length > 0 && (
                <span
                  style={{
                    background: 'var(--gold)',
                    color: '#fff',
                    borderRadius: 999,
                    padding: '0 5px',
                    fontSize: '0.66rem'
                  }}
                >
                  {[category, colorFilter, typeFilter].filter((v) => v !== 'All').length}
                </span>
              )}
            </button>
          </div>

          {/* Collapsible Filter Drawer */}
          {filtersOpen && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {showCategoryFilter && (
                <div style={{ display: 'flex', gap: 6 }}>
                  {['All', 'Dress', 'Jewelry'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`btn btn-sm ${category === cat ? 'btn-primary' : 'btn-outline'}`}
                      style={{ flex: 1, padding: '6px 10px' }}
                      onClick={() => {
                        setCategory(cat);
                        setTypeFilter('All');
                      }}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}

              <div className="inv-filter-drawer" style={{ marginTop: 0, paddingTop: 0, borderTop: 'none' }}>
                <select value={colorFilter} onChange={(e) => setColorFilter(e.target.value)}>
                  {colorOptions.map((c) => (
                    <option key={c} value={c}>{c === 'All' ? 'All Colors' : c}</option>
                  ))}
                </select>
                <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                  {typeOptions.map((t) => (
                    <option key={t} value={t}>{t === 'All' ? 'All Types' : t}</option>
                  ))}
                </select>
              </div>

              {(category !== 'All' || colorFilter !== 'All' || typeFilter !== 'All' || search) && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setCategory('All');
                    setColorFilter('All');
                    setTypeFilter('All');
                    setSearch('');
                  }}
                >
                  Clear All Filters
                </button>
              )}
            </div>
          )}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
              <span className="badge badge-gold" style={{ padding: '5px 12px', fontSize: '0.76rem' }}>
                Checking availability for{' '}
                {dateMode === 'single'
                  ? formatDate(requiredDate)
                  : `${formatDate(rangeStart)} → ${formatDate(rangeEnd)}`}
                ...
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
                    <div className="skeleton" style={{ width: '78%', height: 16 }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                      <div className="skeleton" style={{ width: 54, height: 18 }} />
                      <div className="skeleton" style={{ width: 46, height: 24, borderRadius: 8 }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 40 }}>
            <h3 style={{ marginTop: 0 }}>No available pieces for {requiredDate}</h3>
            <p style={{ color: 'var(--ink-muted)' }}>Try choosing another date or clearing your search filter.</p>
          </div>
        ) : (
          <div className="product-grid">
            {filteredProducts.map((p) => (
              <div
                className="product-card"
                key={p.id}
                style={{ cursor: 'pointer' }}
                onClick={() => setViewingProduct(p)}
              >
                <div className="product-img-wrap">
                  {p.imageUrl ? (
                    <img src={resolveImageUrl(p.imageUrl)} alt={p.name} />
                  ) : (
                    <Sparkles size={34} color="#b48332" />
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

                  <div style={{ marginTop: 'auto', paddingTop: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    {p.priceVisible && p.price !== null ? (
                      <div className="product-price">{formatCurrency(p.price)}</div>
                    ) : (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.8rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                        <Tag size={13} color="var(--gold)" /> On Request
                      </div>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ padding: '4px 9px', fontSize: '0.74rem' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setViewingProduct(p);
                      }}
                    >
                      View
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {viewingProduct && (
        <ProductDetailModal
          product={viewingProduct}
          isAdmin={false}
          store={store}
          requiredDate={requiredDate}
          windowInfo={windowInfo}
          onClose={() => setViewingProduct(null)}
        />
      )}

      {showTryOn && (
        <VirtualTryOnModal products={products} onClose={() => setShowTryOn(false)} />
      )}
    </div>
  );
}
