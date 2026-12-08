import React from 'react';
import {
  X,
  Sparkles,
  Tag,
  MapPin,
  Eye,
  EyeOff,
  CalendarPlus,
  Pencil,
  MessageCircle,
  Calendar
} from 'lucide-react';
import { formatCurrency, resolveImageUrl, buildWhatsAppUrl } from '../api.js';

export default function ProductDetailModal({
  product,
  isAdmin = false,
  store = null,
  requiredDate = null,
  windowInfo = null,
  onClose,
  onBook,
  onEdit
}) {
  if (!product) return null;

  const inquiryHref =
    !isAdmin && store?.phone
      ? buildWhatsAppUrl(
          store.phone,
          `Hello *${store.name}*, I'm interested in renting *#${product.itemCode} - ${product.name}* (${product.type}, ${product.color})${
            requiredDate ? ` for *${requiredDate}*` : ''
          }. Please share availability & details.`
        )
      : null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span className="badge badge-gold">#{product.itemCode}</span>
            <h2 style={{ fontSize: '1.18rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {product.name}
            </h2>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={16} /> Close
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 18, alignItems: 'start' }}>
            {/* Full Product Image */}
            <div
              style={{
                width: '100%',
                aspectRatio: '1 / 1',
                borderRadius: 12,
                overflow: 'hidden',
                border: '1px solid var(--border)',
                background: 'radial-gradient(circle at 50% 45%, #fffdf9, #efe7da)',
                display: 'grid',
                placeItems: 'center'
              }}
            >
              {product.imageUrl ? (
                <img
                  src={resolveImageUrl(product.imageUrl)}
                  alt={product.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <Sparkles size={48} color="#b48332" />
              )}
            </div>

            {/* Full Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <span className="badge badge-gold">Code: #{product.itemCode}</span>
                <span className="badge badge-neutral">{product.category}</span>
                <span className="badge badge-neutral">{product.type}</span>
                <span className="badge badge-neutral">{product.color}</span>
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Rental Price
                </div>
                {isAdmin || (product.priceVisible && product.price !== null) ? (
                  <div style={{ fontSize: '1.45rem', fontWeight: 700, color: 'var(--gold-dark)' }}>
                    {formatCurrency(product.price)}
                  </div>
                ) : (
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.96rem', fontWeight: 600, color: 'var(--ink-muted)', marginTop: 2 }}>
                    <Tag size={15} color="var(--gold)" /> Price on Request
                  </div>
                )}
              </div>

              {isAdmin ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--surface-soft)', padding: 12, borderRadius: 10, fontSize: '0.86rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={15} color="var(--gold)" />
                    <span>Storage: <strong>{product.storageLocation || 'Unassigned'}</strong></span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className={`badge ${product.isAvailable ? 'badge-green' : 'badge-red'}`}>
                      {product.isAvailable ? 'Active & Available' : 'Unavailable'}
                    </span>
                    <span className={`badge ${product.priceVisible ? 'badge-gold' : 'badge-neutral'}`}>
                      {product.priceVisible ? <Eye size={12} /> : <EyeOff size={12} />}
                      {product.priceVisible ? 'Price Visible' : 'Price Hidden'}
                    </span>
                  </div>
                </div>
              ) : (
                requiredDate && (
                  <div style={{ background: 'var(--surface-soft)', padding: 12, borderRadius: 10, fontSize: '0.84rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--emerald)' }}>
                      <Calendar size={14} /> Available for {requiredDate}
                    </div>
                    {windowInfo && (
                      <div style={{ color: 'var(--ink-muted)', marginTop: 3 }}>
                        Collection: <strong>{windowInfo.startDate}</strong> · Return: <strong>{windowInfo.endDate}</strong>
                      </div>
                    )}
                  </div>
                )
              )}

              {/* Actions */}
              <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                {isAdmin ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-gold"
                      style={{ flex: 1 }}
                      onClick={() => {
                        onClose();
                        onBook?.(product);
                      }}
                    >
                      <CalendarPlus size={16} /> Book Item
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => {
                        onClose();
                        onEdit?.(product);
                      }}
                    >
                      <Pencil size={15} /> Edit
                    </button>
                  </>
                ) : (
                  inquiryHref && (
                    <a
                      href={inquiryHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-gold"
                      style={{ flex: 1, textDecoration: 'none', background: '#16a34a' }}
                    >
                      <MessageCircle size={16} /> Inquire on WhatsApp
                    </a>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
