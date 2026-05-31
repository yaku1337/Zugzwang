// Test setup: polyfills + global error capture for jsdom.
import "@testing-library/react";

// jsdom has no ResizeObserver. Provide a minimal implementation that
// fires an initial observation with the element's current bounding box,
// which is what react-chessboard relies on to compute square width.
class TestResizeObserver {
  private cb: ResizeObserverCallback;
  private targets = new Set<Element>();
  constructor(cb: ResizeObserverCallback) {
    this.cb = cb;
  }
  observe(target: Element) {
    this.targets.add(target);
    // Fire synchronously on next microtask so consumers can read width.
    queueMicrotask(() => {
      const rect = (target as HTMLElement).getBoundingClientRect();
      this.cb(
        [
          {
            target,
            contentRect: rect,
            borderBoxSize: [],
            contentBoxSize: [],
            devicePixelContentBoxSize: [],
          } as unknown as ResizeObserverEntry,
        ],
        this as unknown as ResizeObserver,
      );
    });
  }
  unobserve(target: Element) {
    this.targets.delete(target);
  }
  disconnect() {
    this.targets.clear();
  }
}
(globalThis as unknown as { ResizeObserver: typeof ResizeObserver }).ResizeObserver =
  TestResizeObserver as unknown as typeof ResizeObserver;

// jsdom returns 0 for getBoundingClientRect by default. Patch it to return
// the inline pixel width/height we set on the test container.
const origGetBCR = Element.prototype.getBoundingClientRect;
Element.prototype.getBoundingClientRect = function () {
  const el = this as HTMLElement;
  const style = el.style;
  const parse = (v: string) => parseFloat(v) || 0;
  const w = parse(style.width);
  const h = parse(style.height);
  if (w || h) {
    return {
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: w,
      bottom: h,
      width: w,
      height: h,
      toJSON: () => ({}),
    } as DOMRect;
  }
  return origGetBCR.call(this);
};
