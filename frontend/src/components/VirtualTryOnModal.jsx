import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  Sparkles,
  X,
  Check,
  RotateCcw,
  Download,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Loader2
} from 'lucide-react';
import { resolveImageUrl, generateVirtualTryOn } from '../api.js';

export default function VirtualTryOnModal({ products = [], onClose }) {
  // Unique product types for quick filter pills
  const typeOptions = useMemo(() => {
    const set = new Set(products.map((p) => (p.type || 'Other').trim()));
    return ['All', ...Array.from(set).sort()];
  }, [products]);

  // step: 1 = Choose Items (1 per type), 2 = Capture Customer Photo, 3 = AI Result
  const [step, setStep] = useState(1);
  const [selectedByType, setSelectedByType] = useState({}); // { [type]: product }
  const [searchQuery, setSearchQuery] = useState('');
  const [activeType, setActiveType] = useState('All');
  const [pickerOpen, setPickerOpen] = useState(true);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const t = (p.type || 'Other').trim();
      if (activeType !== 'All' && t !== activeType) return false;
      if (!q) return true;
      return (
        (p.itemCode && p.itemCode.toLowerCase().includes(q)) ||
        p.name.toLowerCase().includes(q) ||
        t.toLowerCase().includes(q) ||
        (p.color && p.color.toLowerCase().includes(q))
      );
    });
  }, [products, searchQuery, activeType]);

  // Camera & photo capture state
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [capturedPhoto, setCapturedPhoto] = useState('');

  // Gemini generation state
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [resultImage, setResultImage] = useState('');

  const selectedItems = useMemo(() => Object.values(selectedByType), [selectedByType]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  // Attach stream to video when camera becomes active
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive, step]);

  // Auto-start camera when entering Step 2 if no photo captured yet
  useEffect(() => {
    if (step === 2 && !capturedPhoto && !cameraActive) {
      startCamera();
    } else if (step !== 2) {
      stopCamera();
    }
  }, [step]);

  async function startCamera() {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } },
        audio: false
      });
      streamRef.current = stream;
      setCameraActive(true);
    } catch {
      setCameraError('Could not access camera. Please allow camera permission or upload a photo.');
      setCameraActive(false);
    }
  }

  function handleCaptureSnapshot() {
    const video = videoRef.current;
    if (!video) return;
    const w = video.videoWidth || 720;
    const h = video.videoHeight || 960;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedPhoto(dataUrl);
    stopCamera();
  }

  function handleUploadPhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      setCapturedPhoto(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  }

  function toggleSelectItem(type, product) {
    setSelectedByType((prev) => {
      const next = { ...prev };
      if (next[type]?.id === product.id) {
        delete next[type];
      } else {
        next[type] = product; // enforces max 1 item per jewelry type
      }
      return next;
    });
  }

  async function handleGenerateTryOn() {
    if (!capturedPhoto || selectedItems.length === 0) return;
    setGenerating(true);
    setGenError('');
    setResultImage('');
    setStep(3);
    try {
      const res = await generateVirtualTryOn({
        customerImageDataUrl: capturedPhoto,
        items: selectedItems.map((p) => ({
          id: p.id,
          name: p.name,
          type: p.type,
          imageUrl: resolveImageUrl(p.imageUrl)
        }))
      });
      setResultImage(res.imageDataUrl);
    } catch (err) {
      setGenError(err.message || 'Failed to generate virtual try-on');
    } finally {
      setGenerating(false);
    }
  }

  function handleDownloadResult() {
    if (!resultImage) return;
    const a = document.createElement('a');
    a.href = resultImage;
    a.download = `vizha-tryon-${Date.now()}.png`;
    a.click();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ padding: '12px 16px' }}>
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '1.02rem' }}>
              <Sparkles size={16} color="var(--gold)" /> AI Virtual Try-On
            </h2>
            <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
              Step {step} of 3 -{' '}
              {step === 1
                ? 'Search & add 1 item per type'
                : step === 2
                  ? 'Capture your photo'
                  : 'Your AI Try-On Look'}
            </div>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={14} /> Close
          </button>
        </div>

        <div className="modal-body" style={{ padding: '14px 16px' }}>
          {/* STEP 1: COMPACT SEARCHABLE DROPDOWN (1 PER TYPE) */}
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Type Filter Pills */}
              <div className="no-scrollbar" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
                {typeOptions.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`btn btn-sm ${activeType === t ? 'btn-primary' : 'btn-outline'}`}
                    style={{ padding: '4px 10px', fontSize: '0.74rem', whiteSpace: 'nowrap', flexShrink: 0 }}
                    onClick={() => {
                      setActiveType(t);
                      setPickerOpen(true);
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {/* Searchable Product Dropdown */}
              <div style={{ position: 'relative' }}>
                <input
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    fontSize: '0.85rem'
                  }}
                  placeholder="Search #code, name, color..."
                  value={searchQuery}
                  onFocus={() => setPickerOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPickerOpen(true);
                  }}
                />

                {pickerOpen && (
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
                        Select 1 per type ({filteredProducts.length} items)
                      </span>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                        onClick={() => setPickerOpen(false)}
                      >
                        Done
                      </button>
                    </div>
                    {filteredProducts.length === 0 ? (
                      <div style={{ padding: 10, fontSize: '0.8rem', color: 'var(--ink-muted)', textAlign: 'center' }}>
                        No matching products.
                      </div>
                    ) : (
                      filteredProducts.map((p) => {
                        const typeKey = (p.type || 'Other').trim();
                        const isSelected = selectedByType[typeKey]?.id === p.id;
                        return (
                          <div
                            key={p.id}
                            onClick={() => toggleSelectItem(typeKey, p)}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 9,
                              padding: '6px 8px',
                              borderRadius: 8,
                              cursor: 'pointer',
                              background: isSelected ? 'var(--gold-soft)' : 'transparent'
                            }}
                          >
                            <img
                              src={resolveImageUrl(p.imageUrl)}
                              alt={p.name}
                              style={{ width: 34, height: 34, borderRadius: 6, objectFit: 'cover', flexShrink: 0, background: 'var(--surface-soft)' }}
                            />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: '0.82rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                <span style={{ color: 'var(--gold-dark)' }}>#{p.itemCode}</span> {p.name}
                              </div>
                              <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>
                                {typeKey} · {p.color}
                              </div>
                            </div>
                            {isSelected ? (
                              <span className="badge badge-green" style={{ fontSize: '0.68rem' }}>
                                <Check size={11} /> Added
                              </span>
                            ) : (
                              <span className="badge badge-neutral" style={{ fontSize: '0.68rem' }}>+ Add</span>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Selected Items Compact List */}
              {selectedItems.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                    Selected for Try-On ({selectedItems.length}):
                  </div>
                  {selectedItems.map((p) => {
                    const typeKey = (p.type || 'Other').trim();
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
                          style={{ width: 32, height: 32, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '0.8rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            #{p.itemCode} {p.name}
                          </div>
                          <div style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>{typeKey}</div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ padding: '3px 7px' }}
                          onClick={() => toggleSelectItem(typeKey, p)}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingTop: 4 }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  <strong>{selectedItems.length}</strong> selected
                </span>
                <button
                  type="button"
                  className="btn btn-gold btn-sm"
                  disabled={selectedItems.length === 0}
                  onClick={() => {
                    setPickerOpen(false);
                    setStep(2);
                  }}
                >
                  Next: Capture Photo <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: CAPTURE CUSTOMER PHOTO */}
          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
                {selectedItems.map((p) => (
                  <span key={p.id} className="badge badge-gold">
                    {p.type}: {p.name}
                  </span>
                ))}
              </div>

              {cameraError && (
                <div className="alert alert-error" style={{ width: '100%', marginBottom: 0 }}>
                  <AlertTriangle size={16} /> <span>{cameraError}</span>
                </div>
              )}

              <div
                style={{
                  width: '100%',
                  maxWidth: 360,
                  aspectRatio: '3 / 4',
                  borderRadius: 14,
                  overflow: 'hidden',
                  background: '#1b1714',
                  border: '1px solid var(--border)',
                  display: 'grid',
                  placeItems: 'center'
                }}
              >
                {capturedPhoto ? (
                  <img src={capturedPhoto} alt="Captured portrait" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : cameraActive ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <div style={{ color: 'rgba(255,255,255,0.75)', textAlign: 'center', padding: 20 }}>
                    <Camera size={36} color="#d8ad56" />
                    <div style={{ marginTop: 8, fontSize: '0.86rem' }}>Start camera or upload a portrait photo</div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', width: '100%' }}>
                <button type="button" className="btn btn-outline" onClick={() => setStep(1)}>
                  <ArrowLeft size={15} /> Back
                </button>

                {!capturedPhoto ? (
                  <>
                    {cameraActive ? (
                      <button type="button" className="btn btn-gold" onClick={handleCaptureSnapshot}>
                        <Camera size={16} /> Capture Photo
                      </button>
                    ) : (
                      <button type="button" className="btn btn-gold" onClick={startCamera}>
                        <Camera size={16} /> Start Camera
                      </button>
                    )}
                    <label className="btn btn-outline">
                      <Upload size={15} /> Upload Photo
                      <input type="file" accept="image/*" hidden onChange={handleUploadPhoto} />
                    </label>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => {
                        setCapturedPhoto('');
                        startCamera();
                      }}
                    >
                      <RotateCcw size={15} /> Retake
                    </button>
                    <button type="button" className="btn btn-gold" onClick={handleGenerateTryOn}>
                      <Sparkles size={16} /> Generate AI Try-On
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: GEMINI AI OUTPUT */}
          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
              {generating ? (
                <div style={{ padding: '48px 20px', textAlign: 'center' }}>
                  <Loader2 size={38} color="var(--gold)" style={{ animation: 'spin 1s linear infinite' }} />
                  <h3 style={{ marginBottom: 6 }}>Styling Your Look with Gemini AI...</h3>
                  <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                    Placing all {selectedItems.length} selected jewelry item{selectedItems.length === 1 ? '' : 's'} onto your photo.
                  </p>
                </div>
              ) : genError ? (
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="alert alert-error" style={{ marginBottom: 0 }}>
                    <AlertTriangle size={18} /> <span>{genError}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                    <button type="button" className="btn btn-outline" onClick={() => setStep(2)}>
                      <ArrowLeft size={15} /> Back to Photo
                    </button>
                    <button type="button" className="btn btn-gold" onClick={handleGenerateTryOn}>
                      Try Again
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div
                    style={{
                      width: '100%',
                      maxWidth: 420,
                      borderRadius: 14,
                      overflow: 'hidden',
                      border: '2px solid var(--gold)',
                      boxShadow: '0 14px 34px rgba(0,0,0,0.14)'
                    }}
                  >
                    <img src={resultImage} alt="AI Virtual Try-On Result" style={{ width: '100%', display: 'block' }} />
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                    <button type="button" className="btn btn-outline" onClick={() => setStep(1)}>
                      Try Different Jewelry
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => {
                        setCapturedPhoto('');
                        setStep(2);
                      }}
                    >
                      <RotateCcw size={15} /> Retake Photo
                    </button>
                    <button type="button" className="btn btn-gold" onClick={handleDownloadResult}>
                      <Download size={15} /> Download Look
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
