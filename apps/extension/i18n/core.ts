import type { AccessibilityProfile } from '@accessify/core';
import en from './locales/en.json';
import {
  SUPPORTED_LOCALES,
  type MessageTree,
  type SupportedLocale,
  type TranslationKey,
} from './types';

export {
  SUPPORTED_LOCALES,
  type LocaleOption,
  type MessageTree,
  type MessageValue,
  type SupportedLocale,
  type TranslationKey,
} from './types';

export type TranslationParams = Record<string, string | number>;
export type TranslateFn = (key: TranslationKey, params?: TranslationParams) => string;

const SUPPORTED_CODE_SET = new Set<string>(SUPPORTED_LOCALES.map((item) => item.code));

/**
 * Only English (`en`) is bundled synchronously so content scripts avoid
 * bundling ~300 kB of unused locale dictionaries on every webpage.
 * Additional locales are registered lazily via `registerLocaleMessages()`.
 */
const LOADED_MESSAGES: Partial<Record<SupportedLocale, MessageTree>> = {
  en,
};

export function registerLocaleMessages(locale: SupportedLocale, tree: MessageTree): void {
  LOADED_MESSAGES[locale] = tree;
}

export function hasLoadedLocale(locale: SupportedLocale): boolean {
  return LOADED_MESSAGES[locale] !== undefined;
}

export function getLoadedLocaleMessages(locale: SupportedLocale): MessageTree | undefined {
  return LOADED_MESSAGES[locale];
}

export function normalizeLocale(raw?: string | null): SupportedLocale {
  if (!raw) return 'en';
  const base = raw.toLowerCase().split(/[-_]/)[0];
  if (base && SUPPORTED_CODE_SET.has(base)) {
    return base as SupportedLocale;
  }
  return 'en';
}

export function detectBrowserLocale(): SupportedLocale {
  if (typeof chrome !== 'undefined' && chrome.i18n?.getUILanguage) {
    return normalizeLocale(chrome.i18n.getUILanguage());
  }
  if (typeof navigator !== 'undefined' && navigator.language) {
    return normalizeLocale(navigator.language);
  }
  return 'en';
}

export function getLocaleDir(locale: SupportedLocale): 'ltr' | 'rtl' {
  return SUPPORTED_LOCALES.find((item) => item.code === locale)?.dir ?? 'ltr';
}

function resolveNestedMessage(tree: MessageTree | undefined, dotPath: string): string | undefined {
  if (!tree) return undefined;
  const parts = dotPath.split('.');
  let current: MessageTree | string | undefined = tree;

  for (const part of parts) {
    if (typeof current !== 'object' || current === null) {
      return undefined;
    }
    current = current[part];
  }

  return typeof current === 'string' ? current : undefined;
}

export function translate(
  locale: SupportedLocale,
  key: TranslationKey | (string & {}),
  params?: TranslationParams
): string {
  const dict = LOADED_MESSAGES[locale] ?? LOADED_MESSAGES.en;
  let text =
    resolveNestedMessage(dict, key) ?? resolveNestedMessage(LOADED_MESSAGES.en, key) ?? key;

  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      const replacement = String(paramValue);
      text = text.replaceAll(`{${paramKey}}`, () => replacement);
    }
  }

  return text;
}

export function createTranslator(locale: SupportedLocale): TranslateFn {
  return (key, params) => translate(locale, key, params);
}

/**
 * Returns localized name & description for built-in profiles unless the user
 * explicitly customized them away from the default English copy.
 */
export function localizeProfile(
  profile: AccessibilityProfile,
  locale: SupportedLocale
): { name: string; description: string } {
  if (!profile.isBuiltIn) {
    return { name: profile.name, description: profile.description };
  }

  const nameKey = `profiles.builtIn.${profile.id}.name`;
  const descKey = `profiles.builtIn.${profile.id}.description`;
  const defaultEnName = resolveNestedMessage(LOADED_MESSAGES.en, nameKey);
  const defaultEnDesc = resolveNestedMessage(LOADED_MESSAGES.en, descKey);
  const localeTree = LOADED_MESSAGES[locale];

  const name =
    defaultEnName && profile.name === defaultEnName
      ? (resolveNestedMessage(localeTree, nameKey) ?? profile.name)
      : profile.name;

  const description =
    defaultEnDesc && profile.description === defaultEnDesc
      ? (resolveNestedMessage(localeTree, descKey) ?? profile.description)
      : profile.description;

  return { name, description };
}
