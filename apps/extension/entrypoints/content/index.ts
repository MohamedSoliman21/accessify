import { defineContentScript } from 'wxt/utils/define-content-script';
import { isInspectableUrl } from '@accessify/core';
import { ContentRuntime } from './runtime/contentRuntime';

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*', 'file:///*'], // NOSONAR: content script must match http/localhost pages
  runAt: 'document_idle',
  main(ctx) {
    if (!isInspectableUrl(window.location.href)) {
      return;
    }

    const runtime = new ContentRuntime(window, document);
    void runtime.init();

    ctx.onInvalidated(() => {
      runtime.destroy();
    });
  },
});
