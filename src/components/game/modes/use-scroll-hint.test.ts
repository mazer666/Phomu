/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, createRef, type RefObject } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useScrollHint } from './use-scroll-hint';

describe('useScrollHint', () => {
  let container: HTMLDivElement;
  let root: Root;
  const originalResizeObserver = globalThis.ResizeObserver;

  function mountHook(targetRef: RefObject<HTMLElement | null>) {
    function Harness() {
      const canScroll = useScrollHint(targetRef);
      return createElement('div', {
        'data-testid': 'hint',
        'data-can-scroll': String(canScroll),
      });
    }
    act(() => {
      root.render(createElement(Harness));
    });
  }

  function getCanScroll(): boolean {
    return (
      container
        .querySelector('[data-testid="hint"]')
        ?.getAttribute('data-can-scroll') === 'true'
    );
  }

  function setDimensions(
    el: HTMLElement,
    dims: {
      scrollWidth: number;
      clientWidth: number;
      scrollHeight: number;
      clientHeight: number;
    }
  ) {
    Object.defineProperty(el, 'scrollWidth', {
      value: dims.scrollWidth,
      configurable: true,
    });
    Object.defineProperty(el, 'clientWidth', {
      value: dims.clientWidth,
      configurable: true,
    });
    Object.defineProperty(el, 'scrollHeight', {
      value: dims.scrollHeight,
      configurable: true,
    });
    Object.defineProperty(el, 'clientHeight', {
      value: dims.clientHeight,
      configurable: true,
    });
  }

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    globalThis.ResizeObserver = originalResizeObserver;
    vi.restoreAllMocks();
  });

  it('returns false when ref.current is null', () => {
    const ref = createRef<HTMLDivElement>();
    mountHook(ref);
    expect(getCanScroll()).toBe(false);
  });

  it('returns false when content fits within client bounds (diff <= 2)', () => {
    const el = document.createElement('div');
    setDimensions(el, {
      scrollWidth: 102,
      clientWidth: 100,
      scrollHeight: 200,
      clientHeight: 200,
    });
    const ref = { current: el };
    mountHook(ref);
    expect(getCanScroll()).toBe(false);
  });

  it('returns true when horizontal overflow exceeds 2px', () => {
    const el = document.createElement('div');
    setDimensions(el, {
      scrollWidth: 150,
      clientWidth: 100,
      scrollHeight: 200,
      clientHeight: 200,
    });
    const ref = { current: el };
    mountHook(ref);
    expect(getCanScroll()).toBe(true);
  });

  it('returns true when vertical overflow exceeds 2px', () => {
    const el = document.createElement('div');
    setDimensions(el, {
      scrollWidth: 100,
      clientWidth: 100,
      scrollHeight: 250,
      clientHeight: 200,
    });
    const ref = { current: el };
    mountHook(ref);
    expect(getCanScroll()).toBe(true);
  });

  it('updates on scroll events and ResizeObserver notifications, and disconnects on unmount', () => {
    let resizeCallback: ResizeObserverCallback | null = null;
    const observeSpy = vi.fn();
    const disconnectSpy = vi.fn();

    globalThis.ResizeObserver = class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe = observeSpy;
      unobserve = vi.fn();
      disconnect = disconnectSpy;
    } as unknown as typeof ResizeObserver;

    const el = document.createElement('div');
    const child = document.createElement('span');
    el.appendChild(child);
    setDimensions(el, {
      scrollWidth: 100,
      clientWidth: 100,
      scrollHeight: 100,
      clientHeight: 100,
    });

    const ref = { current: el };
    mountHook(ref);
    expect(getCanScroll()).toBe(false);
    expect(observeSpy).toHaveBeenCalledWith(el);
    expect(observeSpy).toHaveBeenCalledWith(child);

    // Grow horizontally and trigger ResizeObserver
    setDimensions(el, {
      scrollWidth: 200,
      clientWidth: 100,
      scrollHeight: 100,
      clientHeight: 100,
    });
    act(() => {
      resizeCallback?.([], {} as ResizeObserver);
    });
    expect(getCanScroll()).toBe(true);

    // Shrink back and trigger scroll event
    setDimensions(el, {
      scrollWidth: 100,
      clientWidth: 100,
      scrollHeight: 100,
      clientHeight: 100,
    });
    act(() => {
      el.dispatchEvent(new Event('scroll'));
    });
    expect(getCanScroll()).toBe(false);

    act(() => root.unmount());
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });

  it('works when ResizeObserver is undefined', () => {
    // @ts-expect-error simulating environment without ResizeObserver
    globalThis.ResizeObserver = undefined;

    const el = document.createElement('div');
    setDimensions(el, {
      scrollWidth: 100,
      clientWidth: 100,
      scrollHeight: 300,
      clientHeight: 100,
    });
    const ref = { current: el };
    mountHook(ref);
    expect(getCanScroll()).toBe(true);
  });
});
