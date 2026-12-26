/**
 * Observes SPA navigation and page visibility with near-zero idle overhead.
 * Avoids mutating website History prototypes directly.
 */
export class ContentPageObserver {
  private lastUrl: string;
  private popstateHandler: (() => void) | null = null;
  private hashchangeHandler: (() => void) | null = null;
  private clickHandler: (() => void) | null = null;
  private visibilityHandler: (() => void) | null = null;
  private checkTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly win: Window,
    private readonly doc: Document,
    private readonly onRouteChange: (nextUrl: string) => void
  ) {
    this.lastUrl = win.location.href;
  }

  start(): void {
    if (this.popstateHandler) return;

    const checkUrl = (): void => {
      const current = this.win.location.href;
      if (current !== this.lastUrl) {
        this.lastUrl = current;
        this.onRouteChange(current);
      }
    };

    const scheduleCheck = (): void => {
      if (this.checkTimer !== null) {
        clearTimeout(this.checkTimer);
      }
      this.checkTimer = setTimeout(() => {
        this.checkTimer = null;
        checkUrl();
      }, 220);
    };

    this.popstateHandler = () => checkUrl();
    this.hashchangeHandler = () => checkUrl();
    this.clickHandler = () => scheduleCheck();
    this.visibilityHandler = () => {
      if (this.doc.visibilityState === 'visible') {
        checkUrl();
      }
    };

    this.win.addEventListener('popstate', this.popstateHandler);
    this.win.addEventListener('hashchange', this.hashchangeHandler);
    this.doc.addEventListener('click', this.clickHandler, { passive: true, capture: true });
    this.doc.addEventListener('visibilitychange', this.visibilityHandler);
  }

  stop(): void {
    if (this.checkTimer !== null) {
      clearTimeout(this.checkTimer);
      this.checkTimer = null;
    }
    if (this.popstateHandler) {
      this.win.removeEventListener('popstate', this.popstateHandler);
      this.popstateHandler = null;
    }
    if (this.hashchangeHandler) {
      this.win.removeEventListener('hashchange', this.hashchangeHandler);
      this.hashchangeHandler = null;
    }
    if (this.clickHandler) {
      this.doc.removeEventListener('click', this.clickHandler, true);
      this.clickHandler = null;
    }
    if (this.visibilityHandler) {
      this.doc.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
  }
}
