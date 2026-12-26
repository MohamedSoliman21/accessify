import { beforeAll, describe, expect, it } from 'vitest';
import { getBuiltInProfiles } from '@accessify/profiles';
import {
  SUPPORTED_LOCALES,
  getLocaleDir,
  localizeProfile,
  normalizeLocale,
  translate,
  type MessageTree,
  type SupportedLocale,
} from '../i18n/core';
import { loadAllLocales } from '../i18n/loader';

function collectLeafKeys(tree: MessageTree, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      keys.push(path);
    } else if (typeof value === 'object' && value !== null) {
      keys.push(...collectLeafKeys(value, path));
    }
  }
  return keys.sort();
}

describe('Nested JSON localization (i18n)', () => {
  let messagesByLocale: Record<SupportedLocale, MessageTree>;

  beforeAll(async () => {
    messagesByLocale = await loadAllLocales();
  });

  it('keeps 100% key parity and non-empty values across all lazily loaded locale files', () => {
    const enKeys = collectLeafKeys(messagesByLocale.en);
    expect(enKeys.length).toBeGreaterThan(150);

    for (const { code } of SUPPORTED_LOCALES) {
      const localeKeys = collectLeafKeys(messagesByLocale[code]);
      expect(localeKeys, `Key mismatch in locale "${code}"`).toEqual(enKeys);

      for (const key of localeKeys) {
        const value = translate(code, key);
        expect(value.trim().length, `Empty value for "${code}:${key}"`).toBeGreaterThan(0);
      }
    }
  });

  it('resolves nested paths, interpolates params, and normalizes locale codes', () => {
    expect(translate('en', 'popup.status.issuesCount', { count: 4 })).toBe('4 issues');
    expect(translate('de', 'popup.status.issuesCount', { count: 4 })).toBe('4 Probleme');
    expect(translate('ar', 'popup.status.issuesCount', { count: 4 })).toBe('4 مشكلات');
    expect(translate('zh', 'popup.status.issuesCount', { count: 4 })).toBe('4 个问题');
    expect(translate('ja', 'popup.status.issuesCount', { count: 4 })).toBe('4 件の課題');
    expect(translate('ko', 'popup.status.issuesCount', { count: 4 })).toBe('4개 문제');
    expect(translate('hi', 'popup.status.issuesCount', { count: 4 })).toBe('4 समस्याएँ');

    expect(getLocaleDir('ar')).toBe('rtl');
    expect(getLocaleDir('de')).toBe('ltr');
    expect(getLocaleDir('ja')).toBe('ltr');

    expect(normalizeLocale('de-DE')).toBe('de');
    expect(normalizeLocale('zh-CN')).toBe('zh');
    expect(normalizeLocale('zh_Hans')).toBe('zh');
    expect(normalizeLocale('ja-JP')).toBe('ja');
    expect(normalizeLocale('ko-KR')).toBe('ko');
    expect(normalizeLocale('hi-IN')).toBe('hi');
    expect(normalizeLocale('ar-EG')).toBe('ar');
    expect(normalizeLocale('pt-BR')).toBe('en');
  });

  it('localizes built-in profiles while preserving user-customized names', () => {
    const builtIns = getBuiltInProfiles();
    const lowVision = builtIns.find((p) => p.id === 'low-vision')!;

    expect(localizeProfile(lowVision, 'de').name).toBe('Sehbehinderung');
    expect(localizeProfile(lowVision, 'ar').name).toBe('ضعف البصر');
    expect(localizeProfile(lowVision, 'zh').name).toBe('低视力');
    expect(localizeProfile(lowVision, 'ja').name).toBe('ロービジョン');
    expect(localizeProfile(lowVision, 'ko').name).toBe('저시력');
    expect(localizeProfile(lowVision, 'hi').name).toBe('कम दृष्टि');

    const customized = { ...lowVision, name: 'My Custom Name' };
    expect(localizeProfile(customized, 'ja').name).toBe('My Custom Name');
  });
});
