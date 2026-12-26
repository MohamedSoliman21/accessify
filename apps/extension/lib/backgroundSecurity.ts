import { extractOrigin, type ExtensionMessage } from '@accessify/core';

export interface MinimalMessageSender {
  id?: string;
  url?: string;
  tab?: {
    id?: number;
    url?: string;
  };
}

export interface AuthorizationResult {
  allowed: boolean;
  reason?: string;
  /**
   * When set, background MUST target this tabId instead of trusting payload.tabId
   * (prevents content scripts from probing or controlling other browser tabs).
   */
  enforcedTabId?: number;
}

function requireOwnOrigin(
  targetOrigin: string,
  senderOrigin: string | null,
  reason: string
): AuthorizationResult {
  return !senderOrigin || targetOrigin !== senderOrigin ? { allowed: false, reason } : { allowed: true };
}

/**
 * Enforces strict MV3 privilege boundaries between trusted extension pages
 * (popup, options, onboarding) and untrusted content-script contexts running
 * inside arbitrary web pages.
 */
export function authorizeBackgroundMessage(
  message: ExtensionMessage,
  sender: MinimalMessageSender,
  expectedRuntimeId?: string
): AuthorizationResult {
  // 1. Reject messages from other extensions or external senders
  if (expectedRuntimeId && sender.id !== expectedRuntimeId) {
    return { allowed: false, reason: 'Unauthorized message sender.' };
  }

  if (!sender.tab) {
    // Trusted extension UI context (popup / options / onboarding)
    return { allowed: true };
  }

  const senderTabId = sender.tab.id;
  const senderUrl = sender.tab.url ?? sender.url;
  const senderOrigin = senderUrl ? extractOrigin(senderUrl) : null;

  switch (message.type) {
    case 'UPDATE_SETTINGS':
    case 'SETTINGS_UPDATED_BROADCAST':
      return {
        allowed: false,
        reason: 'Content scripts cannot overwrite full global settings.',
      };

    case 'PATCH_SETTINGS': {
      if (message.payload.patch.privacy !== undefined || message.payload.enabled !== undefined) {
        return {
          allowed: false,
          reason: 'Content scripts cannot modify privacy or global enablement settings.',
        };
      }
      return { allowed: true };
    }

    case 'TOGGLE_SITE_ENABLED':
      return requireOwnOrigin(
        message.payload.origin,
        senderOrigin,
        'Content scripts may only toggle access for their own origin.'
      );

    case 'APPLY_PROFILE':
      return message.payload.origin
        ? requireOwnOrigin(
            message.payload.origin,
            senderOrigin,
            'Content scripts may only assign site profiles for their own origin.'
          )
        : { allowed: true };

    case 'SAVE_SCAN_REPORT':
      return requireOwnOrigin(
        message.payload.report.origin,
        senderOrigin,
        'Content scripts may only persist scan reports for their own origin.'
      );

    case 'GET_PAGE_STATUS':
    case 'RUN_SCAN':
    case 'RUN_REPAIRS':
    case 'APPROVE_ASSISTED_REPAIR':
    case 'ROLLBACK_REPAIR':
    case 'RESET_PAGE_MODIFICATIONS':
    case 'TOGGLE_TOOLBAR':
    case 'TTS_CONTROL':
    case 'TOGGLE_READING_MODE':
    case 'GET_REPAIR_RECORDS':
    case 'HIGHLIGHT_ELEMENT':
    case 'OPEN_QUICK_JUMP_DIALOG': {
      if (typeof senderTabId !== 'number') {
        return { allowed: false, reason: 'Missing sender tab context.' };
      }
      if (
        message.payload &&
        'tabId' in message.payload &&
        message.payload.tabId !== undefined &&
        message.payload.tabId !== senderTabId
      ) {
        return {
          allowed: false,
          reason: 'Content scripts cannot target other browser tabs.',
        };
      }
      return { allowed: true, enforcedTabId: senderTabId };
    }

    case 'GET_SETTINGS':
    case 'GET_LOCALE_MESSAGES':
    case 'OPEN_OPTIONS_PAGE':
      return { allowed: true };

    default:
      return { allowed: false, reason: 'Unsupported message from content script.' };
  }
}
