import {
  getLoadedLocaleMessages,
  registerLocaleMessages,
  SUPPORTED_LOCALES,
  type MessageTree,
  type SupportedLocale,
} from './core';

const LOCALE_LOADERS: Record<
  Exclude<SupportedLocale, 'en'>,
  () => Promise<{ default: MessageTree }>
> = {
  de: () => import('./locales/de.json'),
  es: () => import('./locales/es.json'),
  fr: () => import('./locales/fr.json'),
  ar: () => import('./locales/ar.json'),
  zh: () => import('./locales/zh.json'),
  ja: () => import('./locales/ja.json'),
  ko: () => import('./locales/ko.json'),
  hi: () => import('./locales/hi.json'),
};

const inFlightLoads = new Map<SupportedLocale, Promise<MessageTree>>();

/**
 * Lazily imports and registers a single locale JSON chunk in extension pages
 * or the ES-module background service worker. Never imported by content scripts.
 */
export async function ensureLocaleLoaded(locale: SupportedLocale): Promise<MessageTree> {
  const existing = getLoadedLocaleMessages(locale);
  if (existing) {
    return existing;
  }

  if (locale === 'en') {
    throw new Error('Default English locale bundle is missing.');
  }

  const pending = inFlightLoads.get(locale);
  if (pending) {
    return pending;
  }

  const loadPromise = LOCALE_LOADERS[locale]()
    .then((mod) => {
      const tree = mod.default;
      registerLocaleMessages(locale, tree);
      return tree;
    })
    .finally(() => {
      inFlightLoads.delete(locale);
    });

  inFlightLoads.set(locale, loadPromise);
  return loadPromise;
}

/**
 * Loads all supported locale bundles (primarily used by automated parity tests).
 */
export async function loadAllLocales(): Promise<Record<SupportedLocale, MessageTree>> {
  const entries = await Promise.all(
    SUPPORTED_LOCALES.map(async ({ code }) => [code, await ensureLocaleLoaded(code)] as const)
  );
  return Object.fromEntries(entries) as Record<SupportedLocale, MessageTree>;
}
