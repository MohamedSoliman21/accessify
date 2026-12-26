import type {
  IssueCategory,
  IssueSeverity,
  ManualCheckItem,
  RepairCategory,
  WcagLevel,
} from '@accessify/core';

export const MANUAL_VERIFICATION_CHECKLIST: readonly ManualCheckItem[] = [
  {
    id: 'manual-keyboard-flow',
    wcagCriterion: '2.1.1 / 2.1.2 / 2.4.3',
    title: 'Keyboard-only navigation and focus order',
    guidance:
      'Navigate the page using only Tab, Shift+Tab, Enter, Space, and Escape to verify there are no keyboard traps and focus follows a logical order.',
  },
  {
    id: 'manual-alt-meaning',
    wcagCriterion: '1.1.1',
    title: 'Quality of image alternative text',
    guidance:
      'Verify that non-empty alt attributes accurately convey the purpose of each image rather than repeating filenames or vague placeholders.',
  },
  {
    id: 'manual-contrast-media',
    wcagCriterion: '1.4.3 / 1.4.11',
    title: 'Contrast over images, gradients, and UI graphics',
    guidance:
      'Automated contrast checks cannot reliably verify text over photos, gradients, or custom canvas/SVG graphics. Inspect those areas visually.',
  },
  {
    id: 'manual-screen-reader',
    wcagCriterion: '1.3.1 / 4.1.2 / 4.1.3',
    title: 'Screen reader announcement and reading order',
    guidance:
      'Test key user journeys with NVDA, VoiceOver, or Windows Narrator to verify reading order, dynamic status updates, and dialog announcements.',
  },
  {
    id: 'manual-captions-audio',
    wcagCriterion: '1.2.1 / 1.2.2',
    title: 'Captions, transcripts, and audio descriptions',
    guidance:
      'Confirm that video and audio media include accurate captions, transcripts, or audio descriptions where applicable.',
  },
  {
    id: 'manual-reflow-zoom',
    wcagCriterion: '1.4.4 / 1.4.10',
    title: 'Reflow and readability at 200%–400% zoom',
    guidance:
      'Zoom the page to 200% and 400% (320px equivalent width) to check that content reflows without overlapping text or requiring two-dimensional scrolling.',
  },
];

export function extractWcagCriteriaFromTags(tags: readonly string[]): string[] {
  const criteria: string[] = [];
  for (const tag of tags) {
    const match = new RegExp(/^wcag(\d)(\d)(\d+)$/).exec(tag);
    if (match) {
      criteria.push(`${match[1]}.${match[2]}.${match[3]}`);
    }
  }
  return Array.from(new Set(criteria));
}

export function extractWcagLevelFromTags(tags: readonly string[]): WcagLevel {
  if (tags.some((t) => t === 'wcag2a' || t === 'wcag21a' || t === 'wcag22a')) return 'A';
  if (tags.some((t) => t === 'wcag2aa' || t === 'wcag21aa' || t === 'wcag22aa')) return 'AA';
  if (tags.some((t) => t === 'wcag2aaa' || t === 'wcag21aaa' || t === 'wcag22aaa')) return 'AAA';
  return 'best-practice';
}

export function mapAxeImpactToSeverity(impact?: string | null): IssueSeverity {
  switch (impact) {
    case 'critical':
      return 'critical';
    case 'serious':
      return 'serious';
    case 'moderate':
      return 'moderate';
    default:
      return 'minor';
  }
}

export function mapAxeRuleToCategory(ruleId: string, tags: readonly string[]): IssueCategory {
  if (ruleId.includes('contrast') || tags.includes('cat.color')) return 'contrast';
  if (
    ruleId.includes('image') ||
    ruleId.includes('alt') ||
    tags.includes('cat.text-alternatives')
  ) {
    return 'images';
  }
  if (ruleId.includes('label') || ruleId.includes('form') || tags.includes('cat.forms')) {
    return 'forms';
  }
  if (ruleId.includes('aria') || tags.includes('cat.aria')) return 'aria';
  if (ruleId.includes('heading') || ruleId === 'page-has-heading-one') return 'headings';
  if (ruleId.includes('landmark') || ruleId === 'region') return 'landmarks';
  if (ruleId.includes('lang') || tags.includes('cat.language')) return 'language';
  if (ruleId.includes('tabindex') || ruleId.includes('focus') || tags.includes('cat.keyboard')) {
    return 'keyboard';
  }
  if (ruleId.includes('target-size')) return 'motor';
  return 'semantics';
}

const AUTOMATIC_AXE_RULES = new Set<string>(['color-contrast']);
const ASSISTED_AXE_RULES = new Set<string>([
  'html-has-lang',
  'html-lang-valid',
  'label',
  'button-name',
  'tabindex',
]);

export function classifyAxeRepairability(ruleId: string): RepairCategory {
  if (AUTOMATIC_AXE_RULES.has(ruleId)) return 'automatic';
  if (ASSISTED_AXE_RULES.has(ruleId)) return 'assisted';
  return 'manual';
}
