/**
 * @vitest-environment jsdom
 *
 * QRScannerModal component tests.
 *
 * Verifies modal visibility, accessible dialog attributes, delayed
 * Html5QrcodeScanner initialization, scan callback, error handling, and cleanup.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';

const scannerMock = vi.hoisted(() => {
  const render = vi.fn();
  const clear = vi.fn().mockResolvedValue(undefined);
  const constructorSpy = vi.fn();
  const state = { shouldThrowOnConstruct: false };

  class MockHtml5QrcodeScanner {
    constructor(elementId: string, config: unknown, verbose: boolean) {
      constructorSpy(elementId, config, verbose);
      if (state.shouldThrowOnConstruct) {
        throw new Error('Camera unavailable');
      }
    }
    render = render;
    clear = clear;
  }

  return {
    MockHtml5QrcodeScanner,
    render,
    clear,
    constructorSpy,
    state,
  };
});

vi.mock('html5-qrcode', () => ({
  Html5QrcodeScanner: scannerMock.MockHtml5QrcodeScanner,
}));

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

describe('QRScannerModal', () => {
  let container: HTMLDivElement;
  let root: Root;
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let onScan: ReturnType<typeof vi.fn<(decodedText: string) => void>>;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    await i18n.changeLanguage('en');

    scannerMock.render.mockReset();
    scannerMock.clear.mockReset().mockResolvedValue(undefined);
    scannerMock.constructorSpy.mockReset();
    scannerMock.state.shouldThrowOnConstruct = false;

    onClose = vi.fn();
    onScan = vi.fn();

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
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

  it('renders nothing and does not initialize scanner when closed', () => {
    renderModal(false);

    expect(
      container.querySelector('[data-phomu-dialog="qr-scanner"]')
    ).toBeNull();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(scannerMock.constructorSpy).not.toHaveBeenCalled();
  });

  it('renders accessible dialog and initializes Html5QrcodeScanner after 300ms', () => {
    renderModal(true);

    const dialog = container.querySelector('[data-phomu-dialog="qr-scanner"]');
    expect(dialog).not.toBeNull();
    expect(dialog!.getAttribute('role')).toBe('dialog');
    expect(dialog!.getAttribute('aria-modal')).toBe('true');
    expect(dialog!.getAttribute('aria-label')).toBe(i18n.t('game.qr.title'));
    expect(container.querySelector('#qr-reader')).not.toBeNull();

    expect(scannerMock.constructorSpy).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(scannerMock.constructorSpy).toHaveBeenCalledWith(
      'qr-reader',
      { fps: 10, qrbox: { width: 250, height: 250 } },
      false
    );
    expect(scannerMock.render).toHaveBeenCalledTimes(1);
  });

  it('invokes onScan and onClose when a QR code is decoded, and ignores scan errors', () => {
    renderModal(true);
    act(() => {
      vi.advanceTimersByTime(300);
    });

    const [onSuccess, onError] = scannerMock.render.mock.calls[0] as [
      (decodedText: string) => void,
      (errorMessage: string) => void,
    ];

    // Scan error callback should be a harmless no-op
    act(() => {
      onError('No QR code found');
    });
    expect(onScan).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      onSuccess('https://phomu.app/card/song-123');
    });
    expect(onScan).toHaveBeenCalledWith('https://phomu.app/card/song-123');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when close or cancel buttons are clicked', () => {
    renderModal(true);

    const closeBtn = container.querySelector(
      `button[aria-label="${i18n.t('common.close')}"]`
    ) as HTMLButtonElement;
    expect(closeBtn).not.toBeNull();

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
  });

  it('displays camera error when Html5QrcodeScanner initialization throws', () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    scannerMock.state.shouldThrowOnConstruct = true;

    renderModal(true);
    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(container.textContent).toContain(i18n.t('game.qr.cameraError'));
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  it('clears the scanner on close and handles clear rejection gracefully', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    scannerMock.clear.mockRejectedValueOnce(new Error('Cleanup failed'));

    renderModal(true);
    act(() => {
      vi.advanceTimersByTime(300);
    });

    renderModal(false);
    await act(async () => {
      await Promise.resolve();
    });

    expect(scannerMock.clear).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalled();
  });
});
