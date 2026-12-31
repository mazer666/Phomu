/**
 * QRScannerModal
 *
 * Full-screen modal for scanning physical Phomu cards.
 * Uses native BarcodeDetector + getUserMedia with a manual code/URL fallback.
 */
'use client';

import { Icon } from '@/components/art/Icon';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';

interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (decodedText: string) => void;
}

interface DetectedBarcode {
  rawValue: string;
}

interface BarcodeDetectorInstance {
  detect(
    image: HTMLVideoElement | HTMLImageElement | ImageBitmap
  ): Promise<DetectedBarcode[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
}

function getBarcodeDetectorConstructor(): BarcodeDetectorConstructor | null {
  if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
    return null;
  }
  const ctor = (
    window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
  ).BarcodeDetector;
  return typeof ctor === 'function' ? ctor : null;
}

export function QRScannerModal({
  isOpen,
  onClose,
  onScan,
}: QRScannerModalProps) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [prevOpen, setPrevOpen] = useState(isOpen);
  const [manualCode, setManualCode] = useState('');

  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    setCameraError(null);
  }

  const isUnsupported =
    isOpen &&
    (!getBarcodeDetectorConstructor() ||
      typeof navigator === 'undefined' ||
      typeof navigator.mediaDevices?.getUserMedia !== 'function');
  const displayedError = isUnsupported ? t('game.qr.cameraError') : cameraError;

  // Focus management and Escape key handling
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, onClose]);

  // Native BarcodeDetector + getUserMedia camera scanning
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const DetectorCtor = getBarcodeDetectorConstructor();
    const getUserMedia =
      typeof navigator !== 'undefined'
        ? navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices)
        : undefined;

    if (!DetectorCtor || typeof getUserMedia !== 'function') {
      return;
    }

    let cancelled = false;
    let detected = false;
    let stream: MediaStream | null = null;
    let rafId: number | null = null;
    const videoEl = videoRef.current;

    const detector = new DetectorCtor({ formats: ['qr_code'] });

    const scanFrame = async () => {
      if (cancelled || detected) {
        return;
      }

      if (videoEl && videoEl.readyState >= 2) {
        try {
          const barcodes = await detector.detect(videoEl);
          if (cancelled || detected) {
            return;
          }
          const decodedText = barcodes.find((b) => b.rawValue)?.rawValue;
          if (decodedText) {
            detected = true;
            onScan(decodedText);
            onClose();
            return;
          }
        } catch {
          // Ignore transient frame detection errors and keep polling
        }
      }

      if (!cancelled && !detected) {
        rafId = window.requestAnimationFrame(() => {
          void scanFrame();
        });
      }
    };

    const startCamera = async () => {
      try {
        const mediaStream = await getUserMedia({
          video: { facingMode: 'environment' },
        });

        if (cancelled) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }

        stream = mediaStream;

        if (videoEl) {
          videoEl.srcObject = mediaStream;
          await videoEl.play?.().catch(() => {});
        }

        rafId = window.requestAnimationFrame(() => {
          void scanFrame();
        });
      } catch (err) {
        if (!cancelled) {
          console.error('QR Initialization failed', err);
          setCameraError(t('game.qr.cameraError'));
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      if (videoEl) {
        videoEl.srcObject = null;
      }
    };
  }, [isOpen, onClose, onScan, t]);

  const handleManualSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = manualCode.trim();
    if (!trimmed) {
      return;
    }
    setManualCode('');
    onScan(trimmed);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          // WHY the marker: the development overlay of the framework brings
          // a dialog of its own into the page. The tests have to be able to
          // tell the dialogs of the product from the one of the tooling.
          data-phomu-dialog="qr-scanner"
          aria-label={t('game.qr.title')}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="qr-scanner-modal fixed inset-0 z-[100] overflow-y-auto flex flex-col bg-black/90 backdrop-blur-xl p-6"
        >
          <header className="shrink-0 flex justify-between items-center mb-8">
            <div>
              <h2 className="text-2xl font-black uppercase text-white">
                {t('game.qr.title')}
              </h2>
              <p className="text-[10px] font-bold opacity-50 uppercase tracking-widest text-white">
                {t('game.qr.hint')}
              </p>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label={t('common.close')}
              className="w-12 h-12 rounded-2xl bg-white/10 text-white flex items-center justify-center font-black"
            >
              <Icon name="close" size={20} />
            </button>
          </header>

          <div className="shrink-0 flex flex-col items-center">
            <div
              id="qr-reader"
              className="w-full max-w-sm aspect-square overflow-hidden rounded-3xl border-2 border-white/20 bg-black/40"
            >
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            </div>

            {displayedError && (
              <p
                role="alert"
                className="mt-4 text-red-500 font-bold text-sm bg-red-500/10 px-4 py-2 rounded-xl"
              >
                {displayedError}
              </p>
            )}

            <form
              onSubmit={handleManualSubmit}
              className="mt-6 w-full max-w-sm flex gap-2"
            >
              <input
                type="text"
                value={manualCode}
                onChange={(event) => setManualCode(event.target.value)}
                aria-label={t('game.qr.hint')}
                placeholder={t('game.qr.hint')}
                className="flex-1 px-4 py-3 rounded-2xl bg-white/10 text-white placeholder:text-white/40 border border-white/20 text-sm focus:outline-none focus:border-[var(--color-accent)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] min-h-[44px]"
              />
              <button
                type="submit"
                disabled={!manualCode.trim()}
                className="px-5 py-3 rounded-2xl bg-[var(--color-accent)] text-black font-black uppercase text-xs tracking-widest disabled:opacity-40"
              >
                {t('common.confirm')}
              </button>
            </form>

            <div className="mt-8 text-center space-y-4 max-w-xs">
              <div className="flex justify-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[var(--color-accent)] animate-ping" />
                <div className="w-2 h-2 rounded-full bg-[var(--color-accent)] animate-ping animation-delay-300" />
                <div className="w-2 h-2 rounded-full bg-[var(--color-accent)] animate-ping animation-delay-600" />
              </div>
              <p className="text-xs text-white/40 font-bold uppercase leading-relaxed">
                {t('game.qr.description')}
              </p>
            </div>
          </div>

          <footer className="shrink-0 mt-auto pt-8">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-5 bg-white text-black rounded-3xl font-black uppercase tracking-widest active:scale-95 transition-all"
            >
              {t('game.qr.cancel')}
            </button>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
