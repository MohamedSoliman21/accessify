import type en from './locales/en.json';

export type SupportedLocale = 'en' | 'de' | 'es' | 'fr' | 'ar' | 'zh' | 'ja' | 'ko' | 'hi';

export interface LocaleOption {
  code: SupportedLocale;
  label: string;
  dir: 'ltr' | 'rtl';
}

export type MessageValue = string | MessageTree;
export interface MessageTree {
  [key: string]: MessageValue;
}

type DotPath<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? `${Prefix}${K}`
    : T[K] extends Record<string, unknown>
      ? DotPath<T[K], `${Prefix}${K}.`>
      : never;
}[keyof T & string];

export type TranslationKey = DotPath<typeof en>;

export const SUPPORTED_LOCALES: readonly LocaleOption[] = [
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'de', label: 'Deutsch', dir: 'ltr' },
  { code: 'es', label: 'Español', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
  { code: 'zh', label: '中文（简体）', dir: 'ltr' },
  { code: 'ja', label: '日本語', dir: 'ltr' },
  { code: 'ko', label: '한국어', dir: 'ltr' },
  { code: 'hi', label: 'हिन्दी', dir: 'ltr' },
] as const;
