import {
  ACCESSIFY_OWNED_ATTR,
  ACCESSIFY_REPAIR_ATTR,
  generateId,
  type RepairPlanItem,
  type RepairRecord,
  type RepairStateSnapshot,
} from '@accessify/core';

interface OwnedPropertyRecord {
  repairId: string;
  ownerToken: string;
  originalValue: string | null;
  originalPriority?: string;
  appliedValue: string;
}

interface InternalRepairEntry {
  record: RepairRecord;
  element: Element;
  plan: RepairPlanItem;
  originalStylePriorities?: Record<string, string>;
  keyboardListener?: (e: KeyboardEvent) => void;
}

/**
 * Subsystem 4: Repair Executor with Property Ownership & Safe Rollback.
 * Tracks every attribute, inline style (including !important priority), and CSS class
 * Accessify modifies. On rollback, ONLY restores properties still holding Accessify's
 * applied value so subsequent changes made by the website itself are never overwritten.
 */
export class RepairExecutor {
  private readonly entries = new Map<string, InternalRepairEntry>();
  private readonly activeRulesByElement = new WeakMap<Element, Set<string>>();
  private readonly pendingByElement = new WeakMap<Element, Map<string, string>>();
  private readonly suppressedRulesByElement = new WeakMap<Element, Set<string>>();
  private readonly attributeOwnership = new WeakMap<Element, Map<string, OwnedPropertyRecord>>();
  private readonly styleOwnership = new WeakMap<Element, Map<string, OwnedPropertyRecord>>();
  private readonly classOwnership = new WeakMap<Element, Set<string>>();

  execute(plan: RepairPlanItem): RepairRecord {
    const element = plan.detection.element;
    const ownerToken = generateId('own');
    const originalState: RepairStateSnapshot = {
      attributes: {},
      styles: {},
      classes: [],
    };
    const appliedState: RepairStateSnapshot = {
      attributes: {},
      styles: {},
      classes: [],
    };
    const originalStylePriorities: Record<string, string> = {};

    try {
      this.applyAttributes(element, plan, ownerToken, originalState, appliedState);
      this.applyStyles(
        element,
        plan,
        ownerToken,
        originalState,
        appliedState,
        originalStylePriorities
      );
      this.applyClasses(element, plan, appliedState);

      // 4. Stamp diagnostic metadata markers cleanly
      const existingMarker = element.getAttribute(ACCESSIFY_REPAIR_ATTR);
      const markers = new Set(existingMarker ? existingMarker.split(' ').filter(Boolean) : []);
      markers.add(plan.ruleId);
      element.setAttribute(ACCESSIFY_REPAIR_ATTR, Array.from(markers).join(' '));
      element.setAttribute(ACCESSIFY_OWNED_ATTR, ownerToken);

      // 5. Optional keyboard bridge when making interactive element focusable
      let keyboardListener: ((e: KeyboardEvent) => void) | undefined;
      if (plan.ruleId === 'unclear-interactive-element') {
        keyboardListener = (event: KeyboardEvent) => {
          const target = event.target as Element | null;
          if (
            target &&
            target !== element &&
            target.closest('input, textarea, select, button, a[href], [contenteditable]')
          ) {
            return;
          }
          const role = element.getAttribute('role')?.toLowerCase();
          if (event.key === 'Enter' || (role !== 'link' && event.key === ' ')) {
            event.preventDefault();
            (element as HTMLElement).click();
          }
        };
        element.addEventListener('keydown', keyboardListener as EventListener);
      }

      const record: RepairRecord = {
        id: plan.id,
        ruleId: plan.ruleId,
        targetSelector: plan.detection.selector,
        originalState,
        appliedState,
        confidence: plan.confidence,
        category: plan.category,
        status: 'applied',
        ownerToken,
        timestamp: new Date().toISOString(),
        reason: plan.reason,
        description: plan.description,
      };

      // Clear any previous pending record for this element + rule
      const pendingMap = this.pendingByElement.get(element);
      const existingPendingId = pendingMap?.get(plan.ruleId);
      if (existingPendingId && existingPendingId !== plan.id) {
        this.entries.delete(existingPendingId);
      }
      pendingMap?.delete(plan.ruleId);

      this.entries.set(plan.id, {
        record,
        element,
        plan,
        originalStylePriorities,
        keyboardListener,
      });
      let activeRules = this.activeRulesByElement.get(element);
      if (!activeRules) {
        activeRules = new Set<string>();
        this.activeRulesByElement.set(element, activeRules);
      }
      activeRules.add(plan.ruleId);
      return structuredClone(record);
    } catch (error) {
      // Best-effort unwind of any partially applied mutations before failing
      const partialRecord: RepairRecord = {
        id: plan.id,
        ruleId: plan.ruleId,
        targetSelector: plan.detection.selector,
        originalState,
        appliedState,
        confidence: plan.confidence,
        category: plan.category,
        status: 'failed',
        ownerToken,
        timestamp: new Date().toISOString(),
        reason: error instanceof Error ? error.message : 'Repair execution failed',
        description: plan.description,
      };
      try {
        this.rollbackAttributes(element, partialRecord);
        this.rollbackStyles(element, partialRecord, originalStylePriorities);
      } catch {
        // Ignore secondary cleanup error
      }
      this.entries.set(plan.id, { record: partialRecord, element, plan });
      return structuredClone(partialRecord);
    }
  }

  registerPending(plan: RepairPlanItem): RepairRecord {
    const element = plan.detection.element;
    let pendingMap = this.pendingByElement.get(element);
    if (!pendingMap) {
      pendingMap = new Map<string, string>();
      this.pendingByElement.set(element, pendingMap);
    }

    // Deduplicate pending entries for the same element + rule so repeated mutations never leak
    const existingId = pendingMap.get(plan.ruleId);
    if (existingId) {
      const existingEntry = this.entries.get(existingId);
      if (existingEntry?.record.status === 'pending') {
        existingEntry.plan = { ...plan, id: existingId };
        existingEntry.record.targetSelector = plan.detection.selector;
        existingEntry.record.appliedState = structuredClone(plan.proposedState);
        existingEntry.record.confidence = plan.confidence;
        existingEntry.record.category = plan.category;
        existingEntry.record.reason = plan.reason;
        existingEntry.record.description = plan.description;
        return structuredClone(existingEntry.record);
      }
    }

    const record: RepairRecord = {
      id: plan.id,
      ruleId: plan.ruleId,
      targetSelector: plan.detection.selector,
      originalState: { attributes: {}, styles: {}, classes: [] },
      appliedState: structuredClone(plan.proposedState),
      confidence: plan.confidence,
      category: plan.category,
      status: 'pending',
      ownerToken: generateId('pending'),
      timestamp: new Date().toISOString(),
      reason: plan.reason,
      description: plan.description,
    };
    this.entries.set(plan.id, { record, element, plan });
    pendingMap.set(plan.ruleId, plan.id);
    return structuredClone(record);
  }

  markStatus(repairId: string, status: RepairRecord['status'], reason?: string): void {
    const entry = this.entries.get(repairId);
    if (!entry) return;
    entry.record.status = status;
    if (reason) {
      entry.record.reason = reason;
    }
  }

  suppressForElement(element: Element, ruleId: string): void {
    let set = this.suppressedRulesByElement.get(element);
    if (!set) {
      set = new Set<string>();
      this.suppressedRulesByElement.set(element, set);
    }
    set.add(ruleId);
  }

  isSuppressedFor(element: Element, ruleId: string): boolean {
    return this.suppressedRulesByElement.get(element)?.has(ruleId) ?? false;
  }

  clearSuppressedForElement(element: Element, ruleId?: string): void {
    if (!ruleId) {
      this.suppressedRulesByElement.delete(element);
      return;
    }
    this.suppressedRulesByElement.get(element)?.delete(ruleId);
  }

  /**
   * Prunes records referencing detached DOM nodes to avoid memory retention across SPA routes.
   */
  pruneDetached(doc: Document): number {
    let removed = 0;
    for (const [id, entry] of this.entries.entries()) {
      if (!doc.contains(entry.element)) {
        if (entry.keyboardListener) {
          entry.element.removeEventListener('keydown', entry.keyboardListener as EventListener);
        }
        this.activeRulesByElement.get(entry.element)?.delete(entry.record.ruleId);
        this.pendingByElement.get(entry.element)?.delete(entry.record.ruleId);
        this.entries.delete(id);
        removed += 1;
      }
    }
    return removed;
  }

  getEntry(repairId: string): InternalRepairEntry | undefined {
    return this.entries.get(repairId);
  }

  getRecords(): RepairRecord[] {
    return Array.from(this.entries.values()).map((entry) => structuredClone(entry.record));
  }

  hasActiveRepairFor(element: Element, ruleId: string): boolean {
    return this.activeRulesByElement.get(element)?.has(ruleId) ?? false;
  }

  /**
   * Rolls back a single repair while strictly respecting website ownership:
   * if the website modified a property after Accessify touched it, Accessify
   * leaves the website's newer value intact.
   */
  rollback(repairId: string, reason = 'Rolled back'): boolean {
    const entry = this.entries.get(repairId);
    if (!entry) return false;
    if (entry.record.status !== 'applied' && entry.record.status !== 'verified') {
      return false;
    }

    const { element, record, keyboardListener, originalStylePriorities } = entry;

    this.rollbackAttributes(element, record);
    this.rollbackStyles(element, record, originalStylePriorities);

    // 3. Remove owned classes
    const ownedClasses = this.classOwnership.get(element);
    for (const cls of record.appliedState.classes) {
      if (ownedClasses?.has(cls)) {
        element.classList.remove(cls);
        ownedClasses.delete(cls);
      }
    }

    // 4. Remove keyboard listener if attached
    if (keyboardListener) {
      element.removeEventListener('keydown', keyboardListener as EventListener);
    }

    // 5. Clean marker attributes if no active repairs remain on this element
    const existingMarker = element.getAttribute(ACCESSIFY_REPAIR_ATTR);
    if (existingMarker) {
      const remaining = existingMarker
        .split(' ')
        .filter((token) => token && token !== record.ruleId);
      if (remaining.length === 0) {
        element.removeAttribute(ACCESSIFY_REPAIR_ATTR);
        element.removeAttribute(ACCESSIFY_OWNED_ATTR);
      } else {
        element.setAttribute(ACCESSIFY_REPAIR_ATTR, remaining.join(' '));
      }
    }

    entry.record.status = 'rolled_back';
    entry.record.reason = reason;
    this.activeRulesByElement.get(element)?.delete(record.ruleId);
    return true;
  }

  rollbackAll(): number {
    let count = 0;
    // Roll back in reverse application order so overlapping states unwind cleanly
    const entriesSnapshot = Array.from(this.entries.entries()).reverse();
    for (const [id, entry] of entriesSnapshot) {
      if (this.rollback(id, 'Full rollback requested')) {
        count += 1;
      }
      this.pendingByElement.delete(entry.element);
      this.suppressedRulesByElement.delete(entry.element);
    }
    this.entries.clear();
    return count;
  }

  private rollbackAttributes(element: Element, record: RepairRecord): void {
    const attrMap = this.attributeOwnership.get(element);
    for (const [attr, appliedVal] of Object.entries(record.appliedState.attributes)) {
      if (appliedVal === null) continue;
      const ownership = attrMap?.get(attr);
      if (ownership?.ownerToken !== record.ownerToken) continue;
      if (element.getAttribute(attr) !== appliedVal) {
        // Website modified this attribute after Accessify applied it; relinquish ownership cleanly
        attrMap?.delete(attr);
        continue;
      }

      const originalVal = record.originalState.attributes[attr];
      if (originalVal === null || originalVal === undefined) {
        element.removeAttribute(attr);
      } else {
        element.setAttribute(attr, originalVal);
      }
      attrMap?.delete(attr);
    }
  }

  private rollbackStyles(
    element: Element,
    record: RepairRecord,
    originalPriorities?: Record<string, string>
  ): void {
    const htmlEl = element as HTMLElement;
    if (!htmlEl.style) return;
    const styleMap = this.styleOwnership.get(element);
    for (const [prop, appliedVal] of Object.entries(record.appliedState.styles)) {
      const ownership = styleMap?.get(prop);
      if (ownership?.ownerToken !== record.ownerToken) continue;
      if (htmlEl.style.getPropertyValue(prop) !== appliedVal) {
        // Website modified this style after Accessify applied it; relinquish ownership cleanly
        styleMap?.delete(prop);
        continue;
      }

      const originalVal = record.originalState.styles[prop];
      const originalPriority = originalPriorities?.[prop] ?? ownership.originalPriority ?? '';
      if (originalVal) {
        htmlEl.style.setProperty(prop, originalVal, originalPriority);
      } else {
        htmlEl.style.removeProperty(prop);
      }
      styleMap?.delete(prop);
    }
  }

  private applyAttributes(
    element: Element,
    plan: RepairPlanItem,
    ownerToken: string,
    originalState: RepairStateSnapshot,
    appliedState: RepairStateSnapshot
  ): void {
    const attrMap = this.getOrCreateMap(this.attributeOwnership, element);
    for (const [attr, nextVal] of Object.entries(plan.proposedState.attributes)) {
      if (nextVal === null) continue;
      const prevVal = element.getAttribute(attr);
      originalState.attributes[attr] = prevVal;
      element.setAttribute(attr, nextVal);
      appliedState.attributes[attr] = nextVal;

      attrMap.set(attr, {
        repairId: plan.id,
        ownerToken,
        originalValue: prevVal,
        appliedValue: nextVal,
      });
    }
  }

  private applyStyles(
    element: Element,
    plan: RepairPlanItem,
    ownerToken: string,
    originalState: RepairStateSnapshot,
    appliedState: RepairStateSnapshot,
    originalPriorities: Record<string, string>
  ): void {
    const htmlEl = element as HTMLElement;
    if (!htmlEl.style) return;
    const styleMap = this.getOrCreateMap(this.styleOwnership, element);
    for (const [prop, nextVal] of Object.entries(plan.proposedState.styles)) {
      const prevVal = htmlEl.style.getPropertyValue(prop);
      const prevPriority = htmlEl.style.getPropertyPriority(prop);
      originalState.styles[prop] = prevVal;
      originalPriorities[prop] = prevPriority;

      if (nextVal === '') {
        htmlEl.style.removeProperty(prop);
      } else {
        htmlEl.style.setProperty(prop, nextVal);
      }
      const actualApplied = htmlEl.style.getPropertyValue(prop);
      appliedState.styles[prop] = actualApplied;

      styleMap.set(prop, {
        repairId: plan.id,
        ownerToken,
        originalValue: prevVal,
        originalPriority: prevPriority,
        appliedValue: actualApplied,
      });
    }
  }

  private applyClasses(
    element: Element,
    plan: RepairPlanItem,
    appliedState: RepairStateSnapshot
  ): void {
    let ownedClasses = this.classOwnership.get(element);
    if (!ownedClasses) {
      ownedClasses = new Set<string>();
      this.classOwnership.set(element, ownedClasses);
    }
    for (const cls of plan.proposedState.classes) {
      if (!element.classList.contains(cls)) {
        element.classList.add(cls);
        appliedState.classes.push(cls);
        ownedClasses.add(cls);
      }
    }
  }

  private getOrCreateMap<K, V>(weakMap: WeakMap<Element, Map<K, V>>, element: Element): Map<K, V> {
    let existing = weakMap.get(element);
    if (!existing) {
      existing = new Map<K, V>();
      weakMap.set(element, existing);
    }
    return existing;
  }
}
