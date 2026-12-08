import React, { useEffect, useMemo, useState } from 'react';
import {
  Store,
  Package,
  ShoppingBag,
  IndianRupee,
  Plus,
  Copy,
  ExternalLink,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  X
} from 'lucide-react';
import {
  formatCurrency,
  fetchMasterOverview,
  registerStore,
  deleteStore
} from '../api.js';

export default function MasterPage() {
  const [stats, setStats] = useState({
    totalStores: 0,
    totalProducts: 0,
    totalBookings: 0,
    totalRevenue: 0
  });
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [banner, setBanner] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  // Register New Store modal
  const [showRegister, setShowRegister] = useState(false);
  const [saving, setSaving] = useState(false);

  // Delete confirmation modal
  const [storeToDelete, setStoreToDelete] = useState(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    password: '',
    address: '',
    gstin: '',
    description: ''
  });

  const showBanner = (type, text) => {
    setBanner({ type, text });
    setTimeout(() => setBanner((prev) => (prev?.text === text ? null : prev)), 6000);
  };

  async function loadOverview() {
    setLoading(true);
    try {
      const res = await fetchMasterOverview();
      setStats(res.stats || { totalStores: 0, totalProducts: 0, totalBookings: 0, totalRevenue: 0 });
      setStores(res.stores || []);
    } catch (err) {
      showBanner('error', err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  const filteredStores = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return stores;
    return stores.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.storeLoginId.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        (s.address && s.address.toLowerCase().includes(q))
    );
  }, [stores, search]);

  async function handleRegisterStore(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await registerStore(form);
      showBanner(
        'success',
        `Registered "${res.store.name}"! Store ID: ${res.store.storeLoginId.toUpperCase()} · Login Phone: ${res.store.phone}`
      );
      setForm({ name: '', phone: '', password: '', address: '', gstin: '', description: '' });
      setShowRegister(false);
      await loadOverview();
    } catch (err) {
      showBanner('error', err.message);
    } finally {
      setSaving(false);
    }
  }

  function openDeleteModal(s) {
    setStoreToDelete(s);
    setDeleteConfirmText('');
  }

  async function handleConfirmDeleteStore(e) {
    e.preventDefault();
    if (!storeToDelete) return;
    setDeleting(true);
    try {
      await deleteStore(storeToDelete.id);
      showBanner('success', `Deleted store "${storeToDelete.name}".`);
      setStoreToDelete(null);
      setDeleteConfirmText('');
      await loadOverview();
    } catch (err) {
      showBanner('error', err.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <header className="topbar">
        <div className="topbar-inner" style={{ padding: '10px 24px', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="brand-title">Vizha</span>
            <span style={{ color: 'var(--border)' }}>|</span>
            <span className="badge badge-gold">Master Admin</span>
          </div>
          <button className="btn btn-gold btn-sm" onClick={() => setShowRegister(true)}>
            <Plus size={15} /> Register New Store
          </button>
        </div>
      </header>

      <div className="container">
        {banner && (
          <div className={`alert ${banner.type === 'error' ? 'alert-error' : 'alert-success'}`}>
            {banner.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
            <span>{banner.text}</span>
          </div>
        )}

        {/* Platform-wide KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 20 }}>
          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ink-muted)', fontSize: '0.8rem', fontWeight: 600 }}>
              <span>Registered Stores</span>
              <Store size={16} color="var(--gold)" />
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: 6 }}>{stats.totalStores}</div>
          </div>

          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ink-muted)', fontSize: '0.8rem', fontWeight: 600 }}>
              <span>Total Products</span>
              <Package size={16} color="var(--ink)" />
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: 6 }}>{stats.totalProducts}</div>
          </div>

          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ink-muted)', fontSize: '0.8rem', fontWeight: 600 }}>
              <span>Total Bookings</span>
              <ShoppingBag size={16} color="var(--emerald)" />
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: 6 }}>{stats.totalBookings}</div>
          </div>

          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ink-muted)', fontSize: '0.8rem', fontWeight: 600 }}>
              <span>Platform Revenue</span>
              <IndianRupee size={16} color="var(--gold)" />
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: 6, color: 'var(--gold-dark)' }}>
              {formatCurrency(stats.totalRevenue)}
            </div>
          </div>
        </div>

        {/* Registered Stores Table */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <h2 style={{ margin: 0 }}>All Registered Stores ({filteredStores.length})</h2>
            <input
              style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid var(--border)', minWidth: 230 }}
              placeholder="Search store name, ID, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {loading ? (
            <p style={{ color: 'var(--ink-muted)' }}>Loading stores...</p>
          ) : filteredStores.length === 0 ? (
            <p style={{ color: 'var(--ink-muted)' }}>No stores registered yet. Click <strong>Register New Store</strong> above.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Store &amp; ID</th>
                    <th>Phone (Login)</th>
                    <th>Address / GSTIN</th>
                    <th>Products</th>
                    <th>Bookings</th>
                    <th>Revenue</th>
                    <th>Customer Link</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStores.map((s) => {
                    const url = `${window.location.origin}/store/${s.storeHash}`;
                    return (
                      <tr key={s.id}>
                        <td>
                          <strong>{s.name}</strong>
                          <div>
                            <span className="badge badge-gold">{s.storeLoginId.toUpperCase()}</span>
                          </div>
                        </td>
                        <td><strong>{s.phone || '-'}</strong></td>
                        <td>
                          <div style={{ fontSize: '0.82rem' }}>{s.address || '-'}</div>
                          {s.gstin && <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>GSTIN: {s.gstin}</div>}
                        </td>
                        <td><strong>{s.productCount}</strong></td>
                        <td><strong>{s.bookingCount}</strong></td>
                        <td><strong style={{ color: 'var(--gold-dark)' }}>{formatCurrency(s.totalRevenue)}</strong></td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                navigator.clipboard.writeText(url);
                                setCopiedId(s.id);
                                setTimeout(() => setCopiedId(null), 2000);
                              }}
                            >
                              <Copy size={13} /> {copiedId === s.id ? 'Copied' : 'Copy'}
                            </button>
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-outline btn-sm"
                              style={{ textDecoration: 'none' }}
                            >
                              <ExternalLink size={13} />
                            </a>
                          </div>
                        </td>
                        <td>
                          <button className="btn btn-danger btn-sm" onClick={() => openDeleteModal(s)}>
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Register New Store Modal */}
      {showRegister && (
        <div className="modal-backdrop" onClick={() => setShowRegister(false)}>
          <div className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Register New Store</h2>
              <button className="btn btn-outline btn-sm" onClick={() => setShowRegister(false)}>
                <X size={15} /> Close
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleRegisterStore} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="field">
                  <label>Store Name *</label>
                  <input
                    required
                    placeholder="e.g. Royal Bridal Rentals"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label>10-Digit Store Phone (used for Login) *</label>
                  <input
                    type="tel"
                    required
                    inputMode="numeric"
                    maxLength={10}
                    pattern="[0-9]{10}"
                    placeholder="Enter 10-digit mobile number"
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
                  />
                </div>
                <div className="field">
                  <label>Password *</label>
                  <input
                    type="password"
                    required
                    placeholder="Set store login password"
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label>Store Address</label>
                  <input
                    placeholder="Shop No, Street, City"
                    value={form.address}
                    onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label>GSTIN (optional)</label>
                  <input
                    placeholder="22AAAAA0000A1Z5"
                    value={form.gstin}
                    onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label>Invoice Notes / Terms (optional)</label>
                  <textarea
                    rows={2}
                    placeholder="Deposit terms, late return policy..."
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                  <button type="button" className="btn btn-outline" onClick={() => setShowRegister(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-gold" disabled={saving}>
                    <Store size={15} /> {saving ? 'Registering...' : 'Register Store'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      {/* Delete Store Confirmation Modal */}
      {storeToDelete && (
        <div className="modal-backdrop" onClick={() => setStoreToDelete(null)}>
          <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 style={{ color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.15rem' }}>
                <AlertTriangle size={18} /> Confirm Store Deletion
              </h2>
              <button className="btn btn-outline btn-sm" onClick={() => setStoreToDelete(null)}>
                <X size={15} /> Close
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleConfirmDeleteStore} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="alert alert-error" style={{ marginBottom: 0 }}>
                  <span>
                    This will permanently delete <strong>{storeToDelete.name}</strong> ({storeToDelete.storeLoginId.toUpperCase()}), along with its{' '}
                    <strong>{storeToDelete.productCount}</strong> product(s) and <strong>{storeToDelete.bookingCount}</strong> booking(s).
                  </span>
                </div>

                <div className="field">
                  <label>
                    Type <strong>{storeToDelete.storeLoginId.toUpperCase()}</strong> to confirm *
                  </label>
                  <input
                    autoFocus
                    required
                    placeholder={storeToDelete.storeLoginId.toUpperCase()}
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" className="btn btn-outline" onClick={() => setStoreToDelete(null)}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-danger"
                    disabled={
                      deleting ||
                      deleteConfirmText.trim().toUpperCase() !== storeToDelete.storeLoginId.toUpperCase()
                    }
                  >
                    <Trash2 size={15} /> {deleting ? 'Deleting...' : 'Permanently Delete Store'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
