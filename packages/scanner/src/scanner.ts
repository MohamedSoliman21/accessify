import axe from 'axe-core';
import {
  ACCESSIFY_ROOT_ATTR,
  AUTOMATED_SCAN_DISCLAIMER,
  extractOrigin,
  generateId,
  sanitizeHtmlSnippet,
  sanitizeText,
  type AccessibilityIssue,
  type AccessibilityReport,
  type AccessifySettings,
  type RepairRecord,
} from '@accessify/core';
import { runScreenReaderAudit } from '@accessify/screen-reader-assistant';
import {
  detectAdjacentDuplicateLinks,
  detectContinuousMotion,
  detectInspectionLimitations,
  detectMissingAutocomplete,
  detectSmallInteractiveTargets,
  detectSuppressedFocusIndicators,
} from './customChecks.js';
import {
  MANUAL_VERIFICATION_CHECKLIST,
  classifyAxeRepairability,
  extractWcagCriteriaFromTags,
  extractWcagLevelFromTags,
  mapAxeImpactToSeverity,
  mapAxeRuleToCategory,
} from './wcagCatalog.js';

export interface ScanOptions {
  settings: AccessifySettings;
  activeRepairs?: readonly RepairRecord[];
  includeAxe?: boolean;
}

interface AxeRunOutput {
  violations: AccessibilityIssue[];
  needsReview: AccessibilityIssue[];
  passedChecksCount: number;
  errorNote: string | null;
}

const AXE_TO_REPAIR_RULE_MAP: Record<string, string> = {
  'image-alt': 'missing-image-alt',
  'button-name': 'empty-button',
  label: 'missing-form-label',
  'color-contrast': 'low-contrast',
  'html-has-lang': 'missing-document-lang',
  'html-lang-valid': 'missing-document-lang',
  'heading-order': 'heading-hierarchy',
  'page-has-heading-one': 'heading-hierarchy',
  marquee: 'reduced-motion',
};

export class AccessibilityScanner {
  constructor(private readonly doc: Document) {}

  async scan(options: ScanOptions): Promise<AccessibilityReport> {
    const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const includeAxe = options.includeAxe ?? true;

    const axeOutput: AxeRunOutput = includeAxe
      ? await this.runAxeCore()
      : { violations: [], needsReview: [], passedChecksCount: 0, errorNote: null };
    const customIssues = this.runCustomChecks(options.settings);

    const merged = this.deduplicateIssues([...axeOutput.violations, ...customIssues]);

    const activeRepairs = (options.activeRepairs ?? []).filter(
      (r) => r.status === 'applied' || r.status === 'verified'
    );
    const repairedKeys = new Set<string>();
    const repairedElementsByRule = new Map<string, Set<Element>>();
    for (const repair of activeRepairs) {
      repairedKeys.add(`${repair.ruleId}::${repair.targetSelector}`);
      const el = this.safeQueryElement(repair.targetSelector);
      if (el) {
        let set = repairedElementsByRule.get(repair.ruleId);
        if (!set) {
          set = new Set<Element>();
          repairedElementsByRule.set(repair.ruleId, set);
        }
        set.add(el);
      }
    }

    const issues = merged.map((issue) => {
      const canonicalRuleId = AXE_TO_REPAIR_RULE_MAP[issue.ruleId] ?? issue.ruleId;
      const issueEl = this.safeQueryElement(issue.selector);
      const matchedByElement = Boolean(
        issueEl && repairedElementsByRule.get(canonicalRuleId)?.has(issueEl)
      );
      const matchedByKey =
        repairedKeys.has(`${issue.ruleId}::${issue.selector}`) ||
        repairedKeys.has(`${canonicalRuleId}::${issue.selector}`);
      return {
        ...issue,
        repaired: issue.repaired || matchedByKey || matchedByElement,
      };
    });

    const issuesBySeverity = {
      critical: 0,
      serious: 0,
      moderate: 0,
      minor: 0,
    };

    for (const issue of issues) {
      issuesBySeverity[issue.severity] += 1;
    }

    const fixedCount = activeRepairs.length;
    const unresolvedCount = issues.filter((i) => !i.repaired).length;
    const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const limitations = detectInspectionLimitations(this.doc);
    if (axeOutput.errorNote) {
      limitations.notes.push(axeOutput.errorNote);
    }

    const rawUrl = this.doc.location?.href ?? 'https://unknown.local';
    const origin = extractOrigin(rawUrl) ?? 'file://local';

    return {
      id: generateId('report'),
      origin,
      pageTitle: sanitizeText(this.doc.title || origin, 180),
      timestamp: new Date().toISOString(),
      durationMs: Math.max(0, Math.round(end - start)),
      totalIssues: issues.length,
      issuesBySeverity,
      issues,
      needsReviewCount: axeOutput.needsReview.length,
      needsReviewIssues: axeOutput.needsReview,
      passedChecksCount: axeOutput.passedChecksCount,
      fixedCount,
      unresolvedCount,
      manualVerificationItems: MANUAL_VERIFICATION_CHECKLIST.map((item) => ({ ...item })),
      limitations,
      disclaimer: AUTOMATED_SCAN_DISCLAIMER,
    };
  }

  private mapAxeResults(
    items: readonly {
      id: string;
      tags: string[];
      impact?: string | null;
      help: string;
      description: string;
      helpUrl: string;
      nodes: Array<{
        target: unknown;
        failureSummary?: string;
        html?: string;
      }>;
    }[],
    manualByDefault: boolean
  ): AccessibilityIssue[] {
    const mapped: AccessibilityIssue[] = [];
    for (const item of items) {
      const wcagCriteria = extractWcagCriteriaFromTags(item.tags);
      const wcagLevel = extractWcagLevelFromTags(item.tags);
      const severity = mapAxeImpactToSeverity(item.impact);
      const category = mapAxeRuleToCategory(item.id, item.tags);
      const repairability = manualByDefault ? 'manual' : classifyAxeRepairability(item.id);

      for (const node of item.nodes) {
        const selector = Array.isArray(node.target) ? node.target.join(' ') : String(node.target);
        mapped.push({
          id: generateId('axe'),
          ruleId: item.id,
          wcagCriteria,
          wcagLevel,
          severity,
          category,
          title: sanitizeText(item.help, 180),
          description: sanitizeText(node.failureSummary || item.description, 320),
          recommendation: sanitizeText(`${item.help}. Reference: ${item.helpUrl}`, 320),
          selector,
          htmlSnippet: sanitizeHtmlSnippet(node.html || '', 240),
          repairability,
          source: 'axe-core',
          manualVerificationRequired: manualByDefault || repairability === 'manual',
          repaired: false,
        });
      }
    }
    return mapped;
  }

  private async runAxeCore(): Promise<AxeRunOutput> {
    try {
      const results = await axe.run(
        {
          include: [this.doc.documentElement],
          exclude: [[`[${ACCESSIFY_ROOT_ATTR}]`]],
        },
        {
          runOnly: {
            type: 'tag',
            values: [
              'wcag2a',
              'wcag2aa',
              'wcag21a',
              'wcag21aa',
              'wcag22a',
              'wcag22aa',
              'wcag2aaa',
              'best-practice',
            ],
          },
          resultTypes: ['violations', 'incomplete', 'passes'],
          iframes: false,
        }
      );

      return {
        violations: this.mapAxeResults(results.violations, false),
        needsReview: this.mapAxeResults(results.incomplete ?? [], true),
        passedChecksCount: results.passes?.length ?? 0,
        errorNote: null,
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'unknown execution error';
      return {
        violations: [],
        needsReview: [],
        passedChecksCount: 0,
        errorNote: `axe-core automated engine could not complete on this document (${sanitizeText(msg, 120)}); showing custom Accessify checks only.`,
      };
    }
  }

  private runCustomChecks(settings: AccessifySettings): AccessibilityIssue[] {
    return [
      ...runScreenReaderAudit(this.doc, settings.screenReader),
      ...detectSmallInteractiveTargets(this.doc),
      ...detectSuppressedFocusIndicators(this.doc),
      ...detectContinuousMotion(this.doc),
      ...detectMissingAutocomplete(this.doc),
      ...detectAdjacentDuplicateLinks(this.doc),
    ];
  }

  private safeQueryElement(selector: string): Element | null {
    if (!selector) return null;
    try {
      return this.doc.querySelector(selector);
    } catch {
      return null;
    }
  }

  private deduplicateIssues(issues: AccessibilityIssue[]): AccessibilityIssue[] {
    const seenKeys = new Set<string>();
    const seenElementBarriers = new WeakMap<Element, Set<string>>();
    const deduped: AccessibilityIssue[] = [];

    for (const issue of issues) {
      const canonicalRule = AXE_TO_REPAIR_RULE_MAP[issue.ruleId] ?? issue.ruleId;
      const exactKey = `${issue.ruleId}::${issue.selector}`;
      const normalizedKey = `${canonicalRule}::${issue.selector}`;
      const categoryKey = `${issue.category}::${issue.wcagCriteria.join(',')}::${issue.selector}`;

      if (
        seenKeys.has(exactKey) ||
        seenKeys.has(normalizedKey) ||
        (issue.source === 'custom' && seenKeys.has(categoryKey))
      ) {
        continue;
      }

      const resolvedEl = this.safeQueryElement(issue.selector);
      if (resolvedEl) {
        let elementBarriers = seenElementBarriers.get(resolvedEl);
        if (!elementBarriers) {
          elementBarriers = new Set<string>();
          seenElementBarriers.set(resolvedEl, elementBarriers);
        }
        const barrierSig = `${canonicalRule}`;
        if (elementBarriers.has(barrierSig)) {
          continue;
        }
        elementBarriers.add(barrierSig);
      }

      seenKeys.add(exactKey);
      seenKeys.add(normalizedKey);
      seenKeys.add(categoryKey);
      deduped.push(issue);
    }

    return deduped;
  }
}
