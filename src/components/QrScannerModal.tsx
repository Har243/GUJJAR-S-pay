import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import jsQR from 'jsqr';
import { Camera, ImagePlus, QrCode, X, Zap } from 'lucide-react';
import { DEMO_QR_MERCHANTS, formatCompactINR, parseUpiQrString, THEMES } from '../lib/themes';
import type { ThemeId } from '../types/app';
import { EmblemMark } from './EmblemMark';

interface QrScannerModalProps {
  open: boolean;
  themeId: ThemeId;
  onClose: () => void;
  onScan: (payload: { name: string; upiId: string; amountPaise?: number; note?: string; category?: string }) => void;
}

export function QrScannerModal({ open, themeId, onClose, onScan }: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [camState, setCamState] = useState<'starting' | 'active' | 'denied'>('starting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const t = THEMES[themeId] || THEMES['obsidian-gold'];

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let rafId = 0;
    let cancelled = false;
    setCamState('starting');
    setErrorMsg(null);

    const stopAll = () => {
      cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((tr) => tr.stop());
      }
      trackRef.current = null;
      setTorchOn(false);
    };

    const tick = () => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState >= 2) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
          if (decoded?.data) {
            const parsed = parseUpiQrString(decoded.data);
            if (parsed) {
              stopAll();
              onScan(parsed);
              return;
            }
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        .then((s) => {
          if (cancelled) {
            s.getTracks().forEach((tr) => tr.stop());
            return;
          }
          stream = s;
          trackRef.current = s.getVideoTracks()[0] || null;
          if (videoRef.current) {
            videoRef.current.srcObject = s;
            videoRef.current.play().catch(() => {});
          }
          setCamState('active');
          rafId = requestAnimationFrame(tick);
        })
        .catch(() => {
          if (!cancelled) setCamState('denied');
        });
    } else {
      setCamState('denied');
    }

    return () => {
      cancelled = true;
      stopAll();
    };
  }, [open, onScan]);

  const toggleTorch = async () => {
    const tr = trackRef.current as (MediaStreamTrack & { applyConstraints?: (c: unknown) => Promise<void> }) | null;
    if (!tr || !tr.applyConstraints) return;
    try {
      await tr.applyConstraints({ advanced: [{ torch: !torchOn }] });
      setTorchOn((v) => !v);
    } catch {
      setErrorMsg('Flashlight not supported on this device camera');
    }
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, c.width, c.height);
        const decoded = jsQR(data.data, data.width, data.height);
        if (decoded?.data) {
          const parsed = parseUpiQrString(decoded.data);
          if (parsed) {
            onScan(parsed);
            URL.revokeObjectURL(url);
            return;
          }
        }
      }
      setErrorMsg('No valid UPI QR code found in that image.');
      URL.revokeObjectURL(url);
    };
    img.src = url;
    e.target.value = '';
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-[#050608] flex flex-col justify-between overflow-hidden"
        >
          {/* Camera feed behind viewfinder */}
          <video ref={videoRef} playsInline muted className="absolute inset-0 w-full h-full object-cover opacity-55" />
          <canvas ref={canvasRef} className="hidden" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/35 to-black/95 pointer-events-none" />

          {/* Header */}
          <div className="relative z-10 safe-top px-5 pt-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <EmblemMark themeId={themeId} size={26} glow />
              <div>
                <h2 className="font-display font-bold text-base text-white leading-tight">Scan &amp; Pay</h2>
                <p className="text-[11px] text-amber-300/80">UPI Sandbox QR Scanner</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {camState === 'active' && (
                <button
                  onClick={toggleTorch}
                  className={`p-2.5 rounded-full border transition ${
                    torchOn ? 'bg-amber-400 text-black border-amber-300' : 'bg-white/10 text-white border-white/15'
                  }`}
                  aria-label="Toggle flashlight"
                >
                  <Zap size={17} />
                </button>
              )}
              <button
                onClick={onClose}
                className="p-2.5 rounded-full bg-white/10 border border-white/15 text-white hover:bg-white/20"
                aria-label="Close scanner"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Center viewfinder */}
          <div className="relative z-10 flex flex-col items-center justify-center px-6">
            <div className="relative w-64 h-64 rounded-3xl overflow-hidden flex items-center justify-center">
              {/* Accent corners */}
              <div className="absolute top-0 left-0 w-10 h-10 border-t-4 border-l-4 rounded-tl-2xl" style={{ borderColor: t.primary }} />
              <div className="absolute top-0 right-0 w-10 h-10 border-t-4 border-r-4 rounded-tr-2xl" style={{ borderColor: t.primary }} />
              <div className="absolute bottom-0 left-0 w-10 h-10 border-b-4 border-l-4 rounded-bl-2xl" style={{ borderColor: t.primary }} />
              <div className="absolute bottom-0 right-0 w-10 h-10 border-b-4 border-r-4 rounded-br-2xl" style={{ borderColor: t.primary }} />

              {/* Animated laser line */}
              <div
                className="animate-scan-line absolute left-3 right-3 top-3 h-[3px] rounded-full"
                style={{
                  background: `linear-gradient(90deg, transparent, ${t.light}, ${t.primary}, ${t.light}, transparent)`,
                  boxShadow: `0 0 18px ${t.primary}`,
                }}
              />

              {camState !== 'active' && (
                <div className="text-center px-5">
                  <Camera size={32} className="mx-auto text-white/40 mb-2" />
                  <p className="text-xs text-slate-300">
                    {camState === 'starting'
                      ? 'Opening camera...'
                      : 'Camera unavailable — upload a QR image or tap a test merchant below.'}
                  </p>
                </div>
              )}
            </div>

            {errorMsg && (
              <p className="mt-3 text-xs text-rose-300 bg-rose-500/15 border border-rose-500/30 rounded-full px-3.5 py-1.5">
                {errorMsg}
              </p>
            )}

            <button
              onClick={() => fileInputRef.current?.click()}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white backdrop-blur-md"
            >
              <ImagePlus size={15} /> Upload QR from Gallery
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImagePick} />
          </div>

          {/* Simulate test merchant QR drawer */}
          <div className="relative z-10 safe-bottom px-5 pb-4">
            <div className="glass-panel rounded-3xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <QrCode size={14} style={{ color: t.primary }} />
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-300">
                  Simulate Merchant QR (Sandbox)
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_QR_MERCHANTS.map((m) => (
                  <button
                    key={m.upiId}
                    onClick={() => onScan(m)}
                    className="p-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/8 text-left transition"
                  >
                    <p className="text-xs font-semibold text-white truncate">{m.name}</p>
                    <p className="text-[10px] font-mono-num mt-0.5" style={{ color: t.light }}>
                      {formatCompactINR(m.amountPaise)} · {m.category}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
