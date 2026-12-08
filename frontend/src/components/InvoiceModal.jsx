import React from 'react';
import { Printer, MessageCircle, X } from 'lucide-react';
import { formatCurrency, buildWhatsAppUrl } from '../api.js';

export default function InvoiceModal({ store, booking, bookings, onClose }) {
  const list = Array.isArray(bookings) && bookings.length > 0 ? bookings : booking ? [booking] : [];
  if (list.length === 0 || !store) return null;

  const first = list[0];
  const invoiceNo = `INV-${store.id}-${String(first.id).padStart(4, '0')}`;
  const issuedDate = first.createdAt ? first.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10);

  const totalBase = list.reduce((sum, b) => sum + Number(b.basePrice || 0), 0);
  const totalDiscount = list.reduce((sum, b) => sum + Number(b.discountAmount || 0), 0);
  const totalFinal = list.reduce((sum, b) => sum + Number(b.finalPrice || 0), 0);

  const itemLines = list.map(
    (b, i) => `${i + 1}. ${b.productName} (${b.productType} · ${b.productColor}) — ${formatCurrency(b.basePrice)}`
  );

  const whatsappLines = [
    `*${store.name}* — Rental Invoice`,
    store.address ? `Address: ${store.address}` : null,
    store.gstin ? `GSTIN: ${store.gstin}` : null,
    store.phone ? `Store Phone: ${store.phone}` : null,
    `-------------------------`,
    `Invoice No: ${invoiceNo}`,
    `Date: ${issuedDate}`,
    `Customer: ${first.customerName}${first.customerPhone ? ` (${first.customerPhone})` : ''}`,
    `-------------------------`,
    `Items (${list.length}):`,
    ...itemLines,
    `-------------------------`,
    `Function Date: ${first.functionDate}`,
    `Collection Date: ${first.collectionDate}`,
    `Return Date: ${first.returnDate}`,
    `-------------------------`,
    `Subtotal: ${formatCurrency(totalBase)}`,
    totalDiscount > 0 ? `Discount: -${formatCurrency(totalDiscount)}` : null,
    `*Total Payable: ${formatCurrency(totalFinal)}*`,
    store.description ? `\nNote: ${store.description}` : null,
    `\nThank you for choosing ${store.name}!`
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappHref = buildWhatsAppUrl(first.customerPhone, whatsappLines);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 660 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Rental Invoice — {invoiceNo}</h2>
          <button className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={16} /> Close
          </button>
        </div>

        <div className="modal-body">
          <div
            id="printable-invoice"
            style={{
              background: '#fff',
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: 24,
              marginBottom: 18
            }}
          >
            {/* Store Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, borderBottom: '2px solid var(--ink)', paddingBottom: 14, marginBottom: 16 }}>
              <div>
                <h2 style={{ margin: '0 0 4px', fontSize: '1.45rem' }}>{store.name}</h2>
                {store.address && <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>{store.address}</div>}
                {store.gstin && <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>GSTIN: {store.gstin}</div>}
                {store.phone && <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>Phone: {store.phone}</div>}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ink-muted)' }}>
                  Tax / Rental Invoice
                </div>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>{invoiceNo}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>Date: {issuedDate}</div>
              </div>
            </div>

            {/* Customer & Dates */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 18, fontSize: '0.88rem' }}>
              <div>
                <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', color: 'var(--ink-muted)' }}>Billed To</div>
                <div style={{ fontWeight: 700 }}>{first.customerName}</div>
                <div>{first.customerPhone || '—'}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', color: 'var(--ink-muted)' }}>Rental Schedule</div>
                <div>Function: <strong>{first.functionDate}</strong></div>
                <div>Collection: <strong>{first.collectionDate}</strong></div>
                <div>Return: <strong>{first.returnDate}</strong></div>
              </div>
            </div>

            {/* Line Items */}
            <table style={{ marginBottom: 16 }}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Item</th>
                  <th>Category / Color</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {list.map((b, idx) => (
                  <tr key={b.id || idx}>
                    <td>{idx + 1}</td>
                    <td><strong>{b.productName}</strong></td>
                    <td>{b.productType} · {b.productColor}</td>
                    <td style={{ textAlign: 'right' }}>{formatCurrency(b.basePrice)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totals */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, fontSize: '0.9rem' }}>
              <div>Subtotal: <strong>{formatCurrency(totalBase)}</strong></div>
              {totalDiscount > 0 && (
                <div style={{ color: 'var(--emerald)' }}>
                  Discount: <strong>-{formatCurrency(totalDiscount)}</strong>
                </div>
              )}
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--gold-dark)', borderTop: '1px solid var(--border)', paddingTop: 6 }}>
                Total Payable: {formatCurrency(totalFinal)}
              </div>
            </div>

            {store.description && (
              <div style={{ marginTop: 18, paddingTop: 12, borderTop: '1px dashed var(--border)', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                {store.description}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline" onClick={() => window.print()}>
              <Printer size={16} /> Print / Save PDF
            </button>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-gold"
              style={{ textDecoration: 'none', background: '#16a34a' }}
            >
              <MessageCircle size={16} /> Share on WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
