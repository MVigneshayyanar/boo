import React, { useState } from 'react';
import { Download, MessageCircle, X } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { formatCurrency, buildWhatsAppUrl } from '../api.js';

function formatPdfCurrency(amount) {
  const num = Number(amount || 0);
  return `Rs. ${num.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export default function InvoiceModal({ store, booking, bookings, onClose }) {
  const [sharing, setSharing] = useState(false);

  const list = Array.isArray(bookings) && bookings.length > 0 ? bookings : booking ? [booking] : [];
  if (list.length === 0 || !store) return null;

  const first = list[0];
  const invoiceNo = `INV-${store.id}-${String(first.id).padStart(4, '0')}`;
  const issuedDate = first.createdAt ? first.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10);

  const totalBase = list.reduce((sum, b) => sum + Number(b.basePrice || 0), 0);
  const totalDiscount = list.reduce((sum, b) => sum + Number(b.discountAmount || 0), 0);
  const totalFinal = list.reduce((sum, b) => sum + Number(b.finalPrice || 0), 0);
  const totalAdvance = list.reduce((sum, b) => sum + Number(b.advancePaid || 0), 0);
  const totalBalance = Math.max(0, Number((totalFinal - totalAdvance).toFixed(2)));

  function generatePdfDoc() {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const margin = 44;
    const pageW = doc.internal.pageSize.getWidth();
    let y = 52;

    // Store Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(31, 26, 23);
    doc.text(store.name || 'Rental Store', margin, y);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(140, 98, 29);
    doc.text('RENTAL INVOICE', pageW - margin, y - 6, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(107, 94, 84);
    doc.text(invoiceNo, pageW - margin, y + 8, { align: 'right' });
    doc.text(`Date: ${issuedDate}`, pageW - margin, y + 22, { align: 'right' });

    y += 16;
    doc.setFontSize(9.5);
    if (store.address) {
      doc.text(store.address, margin, y);
      y += 13;
    }
    if (store.gstin) {
      doc.text(`GSTIN: ${store.gstin}`, margin, y);
      y += 13;
    }
    if (store.phone) {
      doc.text(`Phone: ${store.phone}`, margin, y);
      y += 13;
    }

    y = Math.max(y + 8, 104);
    doc.setDrawColor(31, 26, 23);
    doc.setLineWidth(1.5);
    doc.line(margin, y, pageW - margin, y);
    y += 22;

    // Billed To & Rental Schedule
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(107, 94, 84);
    doc.text('BILLED TO', margin, y);
    doc.text('RENTAL SCHEDULE', pageW / 2 + 20, y);
    y += 15;

    doc.setFontSize(10.5);
    doc.setTextColor(31, 26, 23);
    doc.setFont('helvetica', 'bold');
    doc.text(first.customerName || '-', margin, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`Function: ${first.functionDate}`, pageW / 2 + 20, y);
    y += 14;
    doc.text(first.customerPhone || '-', margin, y);
    doc.text(`Collection: ${first.collectionDate}`, pageW / 2 + 20, y);
    y += 14;
    doc.text(`Return: ${first.returnDate}`, pageW / 2 + 20, y);
    y += 26;

    // Table Header
    doc.setFillColor(244, 239, 230);
    doc.rect(margin, y - 13, pageW - margin * 2, 22, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(107, 94, 84);
    doc.text('#', margin + 8, y + 1);
    doc.text('ITEM', margin + 32, y + 1);
    doc.text('CATEGORY / COLOR', margin + 230, y + 1);
    doc.text('AMOUNT', pageW - margin - 8, y + 1, { align: 'right' });
    y += 22;

    // Table Rows
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(31, 26, 23);
    list.forEach((b, idx) => {
      doc.text(String(idx + 1), margin + 8, y);
      doc.setFont('helvetica', 'bold');
      doc.text(String(b.productName || '-'), margin + 32, y);
      doc.setFont('helvetica', 'normal');
      doc.text(`${b.productType || ''} - ${b.productColor || ''}`, margin + 230, y);
      doc.text(formatPdfCurrency(b.basePrice), pageW - margin - 8, y, { align: 'right' });
      y += 10;
      doc.setDrawColor(230, 221, 208);
      doc.setLineWidth(0.6);
      doc.line(margin, y, pageW - margin, y);
      y += 18;
    });

    // Totals
    y += 6;
    doc.setFontSize(10.5);
    doc.setTextColor(31, 26, 23);
    doc.text(`Subtotal: ${formatPdfCurrency(totalBase)}`, pageW - margin, y, { align: 'right' });
    y += 16;

    if (totalDiscount > 0) {
      doc.setTextColor(23, 107, 80);
      doc.text(`Discount: - ${formatPdfCurrency(totalDiscount)}`, pageW - margin, y, { align: 'right' });
      y += 16;
    }

    doc.setDrawColor(180, 131, 50);
    doc.setLineWidth(1);
    doc.line(pageW - margin - 180, y - 8, pageW - margin, y - 8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(140, 98, 29);
    doc.text(`Total Payable: ${formatPdfCurrency(totalFinal)}`, pageW - margin, y + 8, { align: 'right' });
    y += 24;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(23, 107, 80);
    doc.text(`Advance Paid: ${formatPdfCurrency(totalAdvance)}`, pageW - margin, y, { align: 'right' });
    y += 16;

    doc.setFont('helvetica', 'bold');
    if (totalBalance > 0) {
      doc.setTextColor(180, 35, 24);
      doc.text(`Balance Due at Pickup: ${formatPdfCurrency(totalBalance)}`, pageW - margin, y, { align: 'right' });
    } else {
      doc.setTextColor(23, 107, 80);
      doc.text('PAID IN FULL', pageW - margin, y, { align: 'right' });
    }
    y += 28;

    if (store.description) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(107, 94, 84);
      const wrapped = doc.splitTextToSize(store.description, pageW - margin * 2);
      doc.text(wrapped, margin, y);
    }

    return doc;
  }

  function handleDownloadPdf() {
    const doc = generatePdfDoc();
    doc.save(`${invoiceNo}.pdf`);
  }

  async function handleSharePdfOnWhatsApp() {
    setSharing(true);
    try {
      const doc = generatePdfDoc();
      const pdfBlob = doc.output('blob');
      const pdfFile = new File([pdfBlob], `${invoiceNo}.pdf`, { type: 'application/pdf' });
      const shareText = `Rental Invoice ${invoiceNo} from ${store.name} - Total Payable: ${formatCurrency(totalFinal)}`;

      // Mobile browsers (iOS Safari / Android Chrome): native file share directly to WhatsApp
      if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({
          files: [pdfFile],
          title: `Invoice ${invoiceNo}`,
          text: shareText
        });
      } else {
        // Desktop fallback: download the PDF and open the customer's WhatsApp chat to attach it
        doc.save(`${invoiceNo}.pdf`);
        const waUrl = buildWhatsAppUrl(
          first.customerPhone,
          `Hello ${first.customerName}, please find your rental invoice *${invoiceNo}* from *${store.name}* (Total: ${formatCurrency(totalFinal)}).`
        );
        window.open(waUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.error('Share PDF error:', err);
      }
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 660 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 style={{ fontSize: '1.08rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            Invoice - {invoiceNo}
          </h2>
          <button className="btn btn-outline btn-sm" style={{ flexShrink: 0 }} onClick={onClose}>
            <X size={15} /> Close
          </button>
        </div>

        <div className="modal-body">
          <div
            id="printable-invoice"
            style={{
              background: '#fff',
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: 20,
              marginBottom: 16
            }}
          >
            {/* Store Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, borderBottom: '2px solid var(--ink)', paddingBottom: 12, marginBottom: 14 }}>
              <div>
                <h2 style={{ margin: '0 0 3px', fontSize: '1.3rem' }}>{store.name}</h2>
                {store.address && <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{store.address}</div>}
                {store.gstin && <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>GSTIN: {store.gstin}</div>}
                {store.phone && <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>Phone: {store.phone}</div>}
              </div>
              <div style={{ fontSize: '0.8rem' }}>
                <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>
                  Rental Invoice
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.94rem', whiteSpace: 'nowrap' }}>{invoiceNo}</div>
                <div style={{ color: 'var(--ink-muted)', whiteSpace: 'nowrap' }}>Date: {issuedDate}</div>
              </div>
            </div>

            {/* Customer & Dates */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 16, fontSize: '0.84rem' }}>
              <div>
                <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: 2 }}>Billed To</div>
                <div style={{ fontWeight: 700 }}>{first.customerName}</div>
                <div>{first.customerPhone || '-'}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: 2 }}>Rental Schedule</div>
                <div style={{ whiteSpace: 'nowrap' }}>Function: <strong>{first.functionDate}</strong></div>
                <div style={{ whiteSpace: 'nowrap' }}>Collection: <strong>{first.collectionDate}</strong></div>
                <div style={{ whiteSpace: 'nowrap' }}>Return: <strong>{first.returnDate}</strong></div>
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
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5, fontSize: '0.88rem' }}>
              <div>Subtotal: <strong>{formatCurrency(totalBase)}</strong></div>
              {totalDiscount > 0 && (
                <div style={{ color: 'var(--emerald)' }}>
                  Discount: <strong>-{formatCurrency(totalDiscount)}</strong>
                </div>
              )}
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--gold-dark)', borderTop: '1px solid var(--border)', paddingTop: 6 }}>
                Total Payable: {formatCurrency(totalFinal)}
              </div>
              <div style={{ color: 'var(--emerald)' }}>
                Advance Paid: <strong>{formatCurrency(totalAdvance)}</strong>
              </div>
              {totalBalance > 0 ? (
                <div style={{ color: 'var(--danger)', fontWeight: 700 }}>
                  Balance Due at Pickup: {formatCurrency(totalBalance)}
                </div>
              ) : (
                <span className="badge badge-green">Paid in Full</span>
              )}
            </div>

            {store.description && (
              <div style={{ marginTop: 18, paddingTop: 12, borderTop: '1px dashed var(--border)', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                {store.description}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline" style={{ flex: '1 1 140px' }} onClick={handleDownloadPdf}>
              <Download size={15} /> Download PDF
            </button>
            <button
              type="button"
              className="btn btn-gold"
              disabled={sharing}
              style={{ flex: '1 1 170px', background: '#16a34a' }}
              onClick={handleSharePdfOnWhatsApp}
            >
              <MessageCircle size={15} /> {sharing ? 'Preparing PDF...' : 'Share PDF on WhatsApp'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
