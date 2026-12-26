import {
  generateId,
  type AccessibilityRule,
  type DetectionResult,
  type InspectionContext,
  type RepairPlanItem,
} from '@accessify/core';

const VALID_BCP47_REGEX = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i;

function normalizeLangTag(raw: string): string | null {
  const cleaned = raw.trim().replaceAll('_', '-');
  if (!cleaned) return null;
  const primary = cleaned.split(/[,;\s]/)[0]?.trim() ?? '';
  return VALID_BCP47_REGEX.test(primary) ? primary.toLowerCase() : null;
}

function inferDocumentLanguage(doc: Document): {
  lang: string;
  category: 'automatic' | 'assisted';
  confidence: number;
  source: string;
} | null {
  // 1. Check explicit document metadata first (highest reliability)
  const metaLang =
    doc.querySelector('meta[http-equiv="content-language" i]')?.getAttribute('content') ??
    doc.querySelector('meta[property="og:locale" i]')?.getAttribute('content') ??
    doc.querySelector('meta[name="language" i]')?.getAttribute('content');

  if (metaLang) {
    const normalized = normalizeLangTag(metaLang);
    if (normalized) {
      return {
        lang: normalized,
        category: 'automatic',
        confidence: 0.92,
        source: 'page metadata (content-language / og:locale)',
      };
    }
  }

  // 2. Fall back to browser locale as an assisted suggestion (requires confirmation)
  const navLang =
    typeof navigator !== 'undefined' && navigator.language
      ? normalizeLangTag(navigator.language)
      : null;

  if (navLang) {
    return {
      lang: navLang,
      category: 'assisted',
      confidence: 0.72,
      source: 'browser default locale',
    };
  }

  return null;
}

export const missingDocumentLangRule: AccessibilityRule = {
  id: 'missing-document-lang',
  name: 'Missing Document Language',
  description:
    'Detects missing or invalid <html lang> attributes and applies a conservative fix when explicit language metadata is present.',
  category: 'language',
  wcagCriteria: ['3.1.1'],
  wcagLevel: 'A',
  defaultRepairCategory: 'assisted',

  detect(context: InspectionContext): DetectionResult[] {
    const html = context.document.documentElement;
    if (!html) return [];

    // During incremental partial batches, skip unless html itself is in batch
    if (context.elements && context.elements.length > 0 && !context.elements.includes(html)) {
      return [];
    }

    const currentLang = html.getAttribute('lang')?.trim() ?? '';
    if (currentLang && VALID_BCP47_REGEX.test(currentLang)) {
      return [];
    }

    const inferred = inferDocumentLanguage(context.document);
    return [
      {
        ruleId: 'missing-document-lang',
        element: html,
        selector: 'html',
        severity: 'serious',
        category: 'language',
        wcagCriteria: ['3.1.1'],
        wcagLevel: 'A',
        description: currentLang
          ? `Document language attribute ("${currentLang}") is invalid.`
          : 'Document <html> element is missing a lang attribute.',
        recommendation: inferred
          ? `Set <html lang="${inferred.lang}"> so screen readers use the right pronunciation profile.`
          : 'Specify a valid BCP 47 language code on <html> (e.g., lang="en").',
        suggestedCategory: inferred?.category ?? 'manual',
        confidence: inferred?.confidence ?? 0.4,
        metadata: inferred ? { ...inferred } : undefined,
      },
    ];
  },

  planRepair(detection: DetectionResult): RepairPlanItem | null {
    const lang = detection.metadata?.lang as string | undefined;
    const source = detection.metadata?.source as string | undefined;

    if (!lang) {
      return {
        id: generateId('rep'),
        ruleId: 'missing-document-lang',
        detection,
        category: 'manual',
        confidence: detection.confidence,
        proposedState: { attributes: {}, styles: {}, classes: [] },
        reason: 'Could not determine document language reliably.',
        description: 'Manual document language attribute required',
        approved: false,
      };
    }

    return {
      id: generateId('rep'),
      ruleId: 'missing-document-lang',
      detection,
      category: detection.suggestedCategory,
      confidence: detection.confidence,
      proposedState: {
        attributes: { lang },
        styles: {},
        classes: [],
      },
      reason: `Detected language "${lang}" from ${source ?? 'document metadata'}.`,
      description: `Set <html lang="${lang}">`,
      approved: detection.suggestedCategory === 'automatic',
    };
  },

  verifyRepair(element: Element) {
    const lang = element.getAttribute('lang')?.trim() ?? '';
    const passed = VALID_BCP47_REGEX.test(lang);
    return {
      passed,
      reason: passed
        ? `Verified valid document language "${lang}".`
        : `Document lang attribute ("${lang}") is still invalid.`,
    };
  },
};
