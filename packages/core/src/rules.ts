import type { RgbaColor } from './color.js';
import type {
  AccessifySettings,
  IssueCategory,
  IssueSeverity,
  RepairCategory,
  RepairRuleId,
  RepairStateSnapshot,
  WcagLevel,
} from './schemas.js';

export interface ResolvedBackgroundCacheEntry {
  color: RgbaColor;
  hasComplexBackground: boolean;
}

export interface InspectionCache {
  computedStyles: WeakMap<Element, CSSStyleDeclaration>;
  resolvedBackgrounds: WeakMap<Element, ResolvedBackgroundCacheEntry>;
  sensitiveZones: WeakMap<Element, boolean>;
  hiddenFromAT: WeakMap<Element, boolean>;
}

/**
 * Pre-classified element buckets collected in a single TreeWalker pass per repair cycle,
 * replacing repeated full-document querySelectorAll sweeps across all rules.
 */
export interface InspectionElementBuckets {
  images: Element[];
  buttons: Element[];
  formControls: Element[];
  contrastText: Element[];
  readableText: Element[];
  styledFocusables: Element[];
  headings: Element[];
  unclearInteractives: Element[];
  animatedCandidates: Element[];
  interactiveTargets: Element[];
}

export interface InspectionContext {
  document: Document;
  root: ParentNode;
  settings: AccessifySettings;
  elements?: readonly Element[];
  cache?: InspectionCache;
  buckets?: InspectionElementBuckets;
}

export interface DetectionResult {
  ruleId: RepairRuleId;
  element: Element;
  selector: string;
  severity: IssueSeverity;
  category: IssueCategory;
  wcagCriteria: string[];
  wcagLevel: WcagLevel;
  description: string;
  recommendation: string;
  suggestedCategory: RepairCategory;
  confidence: number;
  metadata?: Record<string, unknown>;
}

export interface RepairPlanItem {
  id: string;
  ruleId: RepairRuleId;
  detection: DetectionResult;
  category: RepairCategory;
  confidence: number;
  proposedState: RepairStateSnapshot;
  reason: string;
  description: string;
  approved: boolean;
}

export interface VerificationOutcome {
  passed: boolean;
  reason: string;
}

export interface AccessibilityRule {
  readonly id: RepairRuleId;
  readonly name: string;
  readonly description: string;
  readonly category: IssueCategory;
  readonly wcagCriteria: readonly string[];
  readonly wcagLevel: WcagLevel;
  readonly defaultRepairCategory: RepairCategory;
  detect(context: InspectionContext): DetectionResult[];
  planRepair(detection: DetectionResult, context: InspectionContext): RepairPlanItem | null;
  verifyRepair?(
    element: Element,
    plan: RepairPlanItem,
    context: InspectionContext
  ): VerificationOutcome;
}
