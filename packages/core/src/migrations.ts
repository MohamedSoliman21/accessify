import { SCHEMA_VERSION } from './constants.js';
import { createDefaultSettings } from './defaults.js';
import { AccessifySettingsSchema, type AccessifySettings } from './schemas.js';

export interface MigrationResult {
  settings: AccessifySettings;
  migrated: boolean;
  warnings: string[];
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function deepMergeWithDefaults(
  defaults: Record<string, unknown>,
  raw: Record<string, unknown>
): Record<string, unknown> {
  const output: Record<string, unknown> = { ...defaults };
  for (const [key, defaultValue] of Object.entries(defaults)) {
    const incoming = raw[key];
    if (incoming === undefined) {
      continue;
    }
    if (isPlainRecord(defaultValue) && isPlainRecord(incoming)) {
      output[key] = deepMergeWithDefaults(defaultValue, incoming);
    } else {
      output[key] = incoming;
    }
  }
  return output;
}

function applyLegacyV0Migration(
  working: Record<string, unknown>,
  incomingVersion: number,
  warnings: string[]
): void {
  warnings.push(`Migrated settings from schema v${incomingVersion} to v${SCHEMA_VERSION}.`);

  const visualPatch: Record<string, unknown> = isPlainRecord(working.visual)
    ? { ...working.visual }
    : {};
  if (typeof working.fontSize === 'number') {
    visualPatch.fontSizeScale = working.fontSize;
  }
  if (typeof working.highContrast === 'boolean' && working.highContrast) {
    visualPatch.theme = 'high-contrast';
  }
  working.visual = visualPatch;
  working.schemaVersion = SCHEMA_VERSION;
}

/**
 * Validates and migrates persisted settings across schema versions.
 * Falls back safely to defaults on malformed inputs rather than throwing.
 */
function recoverNestedRecord(
  section: string,
  defaultSection: Record<string, unknown>,
  fieldKey: string,
  nestedDefault: Record<string, unknown>,
  fieldVal: Record<string, unknown>
): Record<string, unknown> {
  const nestedRecovered: Record<string, unknown> = { ...nestedDefault };
  for (const [subKey, subVal] of Object.entries(fieldVal)) {
    if (!(subKey in nestedDefault)) continue;
    const subTest = {
      ...createDefaultSettings(),
      [section]: {
        ...defaultSection,
        [fieldKey]: { ...nestedDefault, [subKey]: subVal },
      },
    };
    if (AccessifySettingsSchema.safeParse(subTest).success) {
      nestedRecovered[subKey] = subVal;
    }
  }
  return nestedRecovered;
}

function recoverInvalidSection(
  section: string,
  defaultSection: Record<string, unknown>,
  candidate: Record<string, unknown>
): Record<string, unknown> {
  const recoveredSection: Record<string, unknown> = { ...defaultSection };
  for (const [fieldKey, fieldVal] of Object.entries(candidate)) {
    if (!(fieldKey in defaultSection)) continue;
    const fieldTest = {
      ...createDefaultSettings(),
      [section]: { ...defaultSection, [fieldKey]: fieldVal },
    };
    if (AccessifySettingsSchema.safeParse(fieldTest).success) {
      recoveredSection[fieldKey] = fieldVal;
    } else if (isPlainRecord(defaultSection[fieldKey]) && isPlainRecord(fieldVal)) {
      recoveredSection[fieldKey] = recoverNestedRecord(
        section,
        defaultSection,
        fieldKey,
        defaultSection[fieldKey] as Record<string, unknown>,
        fieldVal
      );
    }
  }
  return recoveredSection;
}

function sanitizeSettingsFields(merged: Record<string, unknown>): Record<string, unknown> {
  const sanitized = createDefaultSettings() as unknown as Record<string, unknown>;
  for (const section of Object.keys(sanitized)) {
    if (section === 'schemaVersion') continue;
    const candidate = merged[section];
    const testObj = { ...createDefaultSettings(), [section]: candidate };
    if (AccessifySettingsSchema.safeParse(testObj).success) {
      sanitized[section] = candidate;
      continue;
    }
    const defaultSection = sanitized[section];
    if (isPlainRecord(defaultSection) && isPlainRecord(candidate)) {
      sanitized[section] = recoverInvalidSection(section, defaultSection, candidate);
    }
  }
  return sanitized;
}

export function migrateSettings(raw: unknown): MigrationResult {
  const defaults = createDefaultSettings();
  const warnings: string[] = [];

  if (!isPlainRecord(raw)) {
    if (raw !== undefined && raw !== null) {
      warnings.push('Stored settings were not an object; restored defaults.');
    }
    return { settings: defaults, migrated: false, warnings };
  }

  const incomingVersion = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 0;
  const working: Record<string, unknown> = { ...raw };
  const migrated = incomingVersion < SCHEMA_VERSION;

  if (incomingVersion > SCHEMA_VERSION) {
    warnings.push(
      `Stored settings used newer schema v${incomingVersion}; normalized to v${SCHEMA_VERSION}.`
    );
  }

  if (migrated) {
    applyLegacyV0Migration(working, incomingVersion, warnings);
  }

  // Enforce current schema version and privacy invariant
  working.schemaVersion = SCHEMA_VERSION;
  if (isPlainRecord(working.privacy)) {
    working.privacy = {
      ...working.privacy,
      originOnlyPreferences: true,
    };
  }

  const merged = deepMergeWithDefaults(defaults as unknown as Record<string, unknown>, working);

  const parsed = AccessifySettingsSchema.safeParse(merged);
  if (parsed.success) {
    return { settings: parsed.data, migrated, warnings };
  }

  // True field-level sanitization so one out-of-bounds value never wipes valid sibling settings
  warnings.push(
    `Some stored fields were invalid (${parsed.error.issues.map((i) => i.path.join('.')).join(', ')}); sanitized to defaults.`
  );

  const sanitized = sanitizeSettingsFields(merged);
  const finalParsed = AccessifySettingsSchema.safeParse(sanitized);
  return {
    settings: finalParsed.success ? finalParsed.data : defaults,
    migrated: true,
    warnings,
  };
}
