import {
  isInsideSensitiveZone,
  type AccessibilityIssue,
  type AccessifySettings,
  type AnnouncementVerbosity,
} from '@accessify/core';
import { isElementHiddenFromAT } from './accessibleName.js';
import { runScreenReaderAudit } from './detectors.js';
import { LiveRegionAnnouncer } from './liveAnnouncer.js';
import { AccessibleNameInspector } from './nameInspector.js';

export type AnnouncementImportance = 'essential' | 'standard' | 'detail';

interface OwnedRoleEnhancement {
  element: Element;
  previousRole: string | null;
  appliedRole: string;
}

export class ScreenReaderAssistant {
  private readonly announcer: LiveRegionAnnouncer;
  private readonly nameInspector: AccessibleNameInspector;
  private ownedEnhancements: OwnedRoleEnhancement[] = [];
  private announcementsEnabled = true;
  private verbosity: AnnouncementVerbosity = 'standard';

  constructor(private readonly doc: Document) {
    this.announcer = new LiveRegionAnnouncer(doc);
    this.nameInspector = new AccessibleNameInspector(doc);
  }

  apply(settings: AccessifySettings): void {
    this.announcementsEnabled = settings.enabled && settings.screenReader.liveAnnouncements;
    this.verbosity = settings.screenReader.announcementVerbosity;

    if (settings.enabled && settings.screenReader.accessibleNameInspector) {
      this.nameInspector.enable();
    } else {
      this.nameInspector.disable();
    }

    if (!settings.enabled || !settings.screenReader.safeAriaEnhancements) {
      this.rollbackEnhancements();
      if (!settings.enabled) {
        this.announcer.destroy();
      }
      return;
    }

    this.applySafeMainLandmarkEnhancement();
  }

  audit(settings: AccessifySettings): AccessibilityIssue[] {
    return runScreenReaderAudit(this.doc, settings.screenReader);
  }

  announce(
    message: string,
    priority: 'polite' | 'assertive' = 'polite',
    importance: AnnouncementImportance = 'standard'
  ): void {
    if (!this.announcementsEnabled) return;
    if (priority !== 'assertive') {
      if (this.verbosity === 'minimal' && importance !== 'essential') {
        return;
      }
      if (this.verbosity === 'standard' && importance === 'detail') {
        return;
      }
    }
    this.announcer.announce(message, priority);
  }

  /**
   * Conservatively adds role="main" ONLY if the document has no existing main landmark
   * AND there is a single unambiguous main-content candidate (#main, #content, or sole <article>).
   * Never overrides existing roles or accessible names.
   */
  private applySafeMainLandmarkEnhancement(): void {
    if (this.doc.querySelector('main, [role="main"]')) {
      return;
    }

    const candidate =
      this.doc.querySelector('#main, #main-content, #content') ??
      (this.doc.querySelectorAll('article').length === 1
        ? this.doc.querySelector('article')
        : null);

    if (
      !candidate ||
      candidate.hasAttribute('role') ||
      isElementHiddenFromAT(candidate) ||
      isInsideSensitiveZone(candidate)
    ) {
      return;
    }

    candidate.setAttribute('role', 'main');
    this.ownedEnhancements.push({
      element: candidate,
      previousRole: null,
      appliedRole: 'main',
    });
  }

  private rollbackEnhancements(): void {
    for (const item of this.ownedEnhancements) {
      // Respect ownership: only restore if the website hasn't subsequently changed the role
      if (item.element.getAttribute('role') === item.appliedRole) {
        if (item.previousRole === null) {
          item.element.removeAttribute('role');
        } else {
          item.element.setAttribute('role', item.previousRole);
        }
      }
    }
    this.ownedEnhancements = [];
  }

  reset(): void {
    this.rollbackEnhancements();
    this.nameInspector.disable();
    this.announcer.destroy();
  }
}
