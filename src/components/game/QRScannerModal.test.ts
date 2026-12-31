/**
 * @vitest-environment jsdom
 *
 * QRScannerModal component tests.
 *
 * Verifies modal visibility, accessible dialog attributes, Escape key and
 * focus management, native BarcodeDetector + getUserMedia scanning, track and
 * animation-frame cleanup, and graceful fallback to manual code/URL entry.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: ReactNode }) => children,
  motion: {
    div: ({
      children,
      initial: _initial,
      animate: _animate,
      exit: _exit,
      ...rest
    }: {
      children?: ReactNode;
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      [key: string]: unknown;
    }) => createElement('div', rest, children),
  },
}));

import { QRScannerModal } from './QRScannerModal';

async function flushMicrotasks(turns = 4) {
  for (let i = 0; i < turns; i += 1) {
    await Promise.resolve();
  }
}

describe('QRScannerModal', () => {
  let container: HTMLDivElement;
  let root: Root;
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let onScan: ReturnType<typeof vi.fn<(decodedText: string) => void>>;

  let detectMock: ReturnType<
    typeof vi.fn<(image: unknown) => Promise<Array<{ rawValue: string }>>>
  >;
  let barcodeDetectorCtorSpy: ReturnType<
    typeof vi.fn<(options?: { formats?: string[] }) => void>
  >;
  let getUserMediaMock: ReturnType<
    typeof vi.fn<(constraints: unknown) => Promise<MediaStream>>
  >;
  let trackStopSpy: ReturnType<typeof vi.fn>;
  let rafQueue: Array<{ id: number; cb: FrameRequestCallback }>;
  let nextRafId: number;
  let cancelRafSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    onClose = vi.fn();
    onScan = vi.fn();

    detectMock = vi.fn().mockResolvedValue([]);
    barcodeDetectorCtorSpy = vi.fn();
    trackStopSpy = vi.fn();
    const mockStream = {
      getTracks: () => [{ stop: trackStopSpy }],
    } as unknown as MediaStream;
    getUserMediaMock = vi.fn().mockResolvedValue(mockStream);

    class MockBarcodeDetector {
      constructor(options?: { formats?: string[] }) {
        barcodeDetectorCtorSpy(options);
      }
      detect = detectMock;
    }

    Object.defineProperty(window, 'BarcodeDetector', {
      value: MockBarcodeDetector,
      configurable: true,
      writable: true,
    });

    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: getUserMediaMock },
      configurable: true,
    });

    // JSDOM HTMLMediaElement.play is not implemented by default
    Object.defineProperty(HTMLMediaElement.prototype, 'play', {
      value: vi.fn().mockResolvedValue(undefined),
      configurable: true,
    });

    rafQueue = [];
    nextRafId = 1;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      const id = nextRafId++;
      rafQueue.push({ id, cb });
      return id;
    });
    cancelRafSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation((id) => {
        rafQueue = rafQueue.filter((item) => item.id !== id);
      });

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    delete (window as unknown as { BarcodeDetector?: unknown }).BarcodeDetector;
    vi.restoreAllMocks();
  });

  function renderModal(isOpen: boolean) {
    act(() => {
      root.render(
        createElement(QRScannerModal, {
          isOpen,
          onClose,
          onScan,
        })
      );
    });
  }

  async function runNextFrame() {
    const next = rafQueue.shift();
    if (!next) {
      return;
    }
    await act(async () => {
      next.cb(performance.now());
      await flushMicrotasks();
    });
  }

  it('renders nothing and does not request camera when closed', () => {
    renderModal(false);

    expect(
      container.querySelector('[data-phomu-dialog="qr-scanner"]')
    ).toBeNull();
    expect(barcodeDetectorCtorSpy).not.toHaveBeenCalled();
    expect(getUserMediaMock).not.toHaveBeenCalled();
  });

  it('renders accessible dialog, focuses close button, and starts BarcodeDetector + getUserMedia', async () => {
    renderModal(true);
    await act(async () => {
      await flushMicrotasks();
    });

    const dialog = container.querySelector('[data-phomu-dialog="qr-scanner"]');
    expect(dialog).not.toBeNull();
    expect(dialog!.getAttribute('role')).toBe('dialog');
    expect(dialog!.getAttribute('aria-modal')).toBe('true');
    expect(dialog!.getAttribute('aria-label')).toBe(i18n.t('game.qr.title'));
    expect(container.querySelector('#qr-reader')).not.toBeNull();

    const closeBtn = container.querySelector(
      `button[aria-label="${i18n.t('common.close')}"]`
    ) as HTMLButtonElement;
    expect(document.activeElement).toBe(closeBtn);

    expect(barcodeDetectorCtorSpy).toHaveBeenCalledWith({
      formats: ['qr_code'],
    });
    expect(getUserMediaMock).toHaveBeenCalledWith({
      video: { facingMode: 'environment' },
    });
  });

  it('polls frames via requestAnimationFrame, ignores transient errors, and invokes onScan + onClose on decode', async () => {
    renderModal(true);
    await act(async () => {
      await flushMicrotasks();
    });

    const video = container.querySelector('video')!;
    Object.defineProperty(video, 'readyState', {
      value: 4,
      configurable: true,
    });

    // Frame 1: transient error should be ignored and polling continues
    detectMock.mockRejectedValueOnce(new Error('Transient frame error'));
    await runNextFrame();
    expect(onScan).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(rafQueue.length).toBe(1);

    // Frame 2: empty result should continue polling
    detectMock.mockResolvedValueOnce([]);
    await runNextFrame();
    expect(onScan).not.toHaveBeenCalled();
    expect(rafQueue.length).toBe(1);

    // Frame 3: decoded QR code
    detectMock.mockResolvedValueOnce([
      { rawValue: 'https://phomu.app/card/song-123' },
    ]);
    await runNextFrame();

    expect(onScan).toHaveBeenCalledWith('https://phomu.app/card/song-123');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stops MediaStream tracks and cancels requestAnimationFrame on close', async () => {
    renderModal(true);
    await act(async () => {
      await flushMicrotasks();
    });

    expect(rafQueue.length).toBe(1);

    renderModal(false);
    await act(async () => {
      await flushMicrotasks();
    });

    expect(cancelRafSpy).toHaveBeenCalled();
    expect(trackStopSpy).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when close button, cancel button, or Escape key is pressed', () => {
    renderModal(true);

    const closeBtn = container.querySelector(
      `button[aria-label="${i18n.t('common.close')}"]`
    ) as HTMLButtonElement;
    act(() => {
      closeBtn.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    const cancelBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes(i18n.t('game.qr.cancel'))
    )!;
    act(() => {
      cancelBtn.click();
    });
    expect(onClose).toHaveBeenCalledTimes(2);

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('falls back gracefully when BarcodeDetector is unavailable and supports manual code submission', () => {
    delete (window as unknown as { BarcodeDetector?: unknown }).BarcodeDetector;

    renderModal(true);

    expect(getUserMediaMock).not.toHaveBeenCalled();
    expect(container.textContent).toContain(i18n.t('game.qr.cameraError'));

    const input = container.querySelector(
      'input[type="text"]'
    ) as HTMLInputElement;
    const form = container.querySelector('form') as HTMLFormElement;

    // Empty / whitespace-only submit does nothing
    act(() => {
      form.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });
    expect(onScan).not.toHaveBeenCalled();

    // Enter code and submit via React onChange
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )!.set!;
    act(() => {
      nativeInputValueSetter.call(input, '  https://phomu.app/card/song-42  ');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      form.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });

    expect(onScan).toHaveBeenCalledWith('https://phomu.app/card/song-42');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('displays camera error when getUserMedia rejects', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    getUserMediaMock.mockRejectedValueOnce(new Error('Permission denied'));

    renderModal(true);
    await act(async () => {
      await flushMicrotasks();
    });

    expect(container.textContent).toContain(i18n.t('game.qr.cameraError'));
    expect(consoleErrorSpy).toHaveBeenCalled();
  });
});
