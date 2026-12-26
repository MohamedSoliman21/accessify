import { useEffect } from 'react';
import type { AccessibilityProfile } from '@accessify/core';
import { useAccessifyStore } from '../stores/useAccessifyStore';
import {
  getLocaleDir,
  hasLoadedLocale,
  localizeProfile,
  translate,
  type TranslationKey,
  type TranslationParams,
} from './core';
import { ensureLocaleLoaded } from './loader';

export * from './core';
export { ensureLocaleLoaded, loadAllLocales } from './loader';

export function useI18n() {
  const locale = useAccessifyStore((state) => state.locale);
  const localeRevision = useAccessifyStore((state) => state.localeRevision);
  const setLocale = useAccessifyStore((state) => state.setLocale);
  const bumpLocaleRevision = useAccessifyStore((state) => state.bumpLocaleRevision);
  const dir = getLocaleDir(locale);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
      document.documentElement.dir = dir;
    }
    if (!hasLoadedLocale(locale)) {
      void ensureLocaleLoaded(locale).then(() => {
        bumpLocaleRevision();
      });
    }
  }, [locale, dir, bumpLocaleRevision]);

  return {
    locale,
    localeRevision,
    dir,
    isRtl: dir === 'rtl',
    setLocale,
    t: (key: TranslationKey, params?: TranslationParams) => translate(locale, key, params),
    localizeProfile: (profile: AccessibilityProfile) => localizeProfile(profile, locale),
  };
}
