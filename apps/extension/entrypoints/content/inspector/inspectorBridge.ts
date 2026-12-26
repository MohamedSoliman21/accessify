import type { AccessibilityEngine, InspectorStats } from '@accessify/accessibility-engine';

export class ContentInspectorBridge {
  constructor(private readonly engine: AccessibilityEngine) {}

  getStats(): InspectorStats {
    return this.engine.getInspectionStats();
  }
}
