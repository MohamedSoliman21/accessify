import React, { useEffect, useMemo, useState } from 'react';
import {
  extractOrigin,
  type AccessibilityProfile,
  type AccessibilityReport,
  type AccessifySettings,
  type RepairRuleId,
  type SettingsPatch,
  type ToolbarPosition,
  type WebsitePreference,
} from '@accessify/core';
import {
  ChromeMessagingAdapter,
  getLocalDataDiagnostics,
  type LocalDataDiagnostics,
} from '@accessify/browser-adapters';
import { createCustomProfile, extractSettingsPatchFromSettings } from '@accessify/profiles';
import type { ProfileExportBundle, SettingsExportBundle } from '@accessify/storage';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  IssueCard,
  ProfileCard,
  Select,
  Slider,
  Switch,
  Tabs,
} from '../../../components/ui';
import { SUPPORTED_LOCALES, useI18n, type SupportedLocale } from '../../../i18n';

const messagingAdapter = new ChromeMessagingAdapter();

const REPAIR_RULE_SPECS: ReadonlyArray<{
  id: RepairRuleId;
  defaultCategory: 'automatic' | 'assisted' | 'manual';
  wcag: string;
}> = [
  { id: 'missing-image-alt', defaultCategory: 'manual', wcag: '1.1.1 (A)' },
  { id: 'empty-button', defaultCategory: 'assisted', wcag: '4.1.2 (A)' },
  { id: 'missing-form-label', defaultCategory: 'automatic', wcag: '1.3.1 / 3.3.2 (A)' },
  { id: 'low-contrast', defaultCategory: 'automatic', wcag: '1.4.3 (AA)' },
  { id: 'missing-focus-indicator', defaultCategory: 'automatic', wcag: '2.4.7 (AA)' },
  { id: 'inadequate-text-size', defaultCategory: 'automatic', wcag: '1.4.4 (AA)' },
  { id: 'missing-document-lang', defaultCategory: 'assisted', wcag: '3.1.1 (A)' },
  { id: 'heading-hierarchy', defaultCategory: 'manual', wcag: '1.3.1 / 2.4.6 (AA)' },
  { id: 'unclear-interactive-element', defaultCategory: 'automatic', wcag: '2.1.1 / 4.1.2 (A)' },
  { id: 'reduced-motion', defaultCategory: 'automatic', wcag: '2.2.2 (A)' },
  { id: 'target-size-minimum', defaultCategory: 'assisted', wcag: '2.5.8 (AA)' },
];

export const OverviewSection: React.FC<{
  settings: AccessifySettings;
  profiles: AccessibilityProfile[];
  reportsCount: number;
  exceptionsCount: number;
  onSetEnabled: (enabled: boolean) => Promise<void>;
  onPatch: (patch: SettingsPatch) => Promise<void>;
  onApplyProfile: (profileId: string) => Promise<void>;
  onNavigate: (section: string) => void;
}> = ({
  settings,
  profiles,
  reportsCount,
  exceptionsCount,
  onSetEnabled,
  onPatch,
  onApplyProfile,
  onNavigate,
}) => {
  const { t, localizeProfile } = useI18n();
  const activeProfile = profiles.find((p) => p.id === settings.activeProfileId);
  const activeProfileLabel = activeProfile
    ? localizeProfile(activeProfile).name
    : settings.activeProfileId;

  const shortcutsList: Array<[string, string]> = [
    ['Alt + Shift + A', t('shortcuts.toolbar.short')],
    ['Alt + Shift + E', t('shortcuts.site.short')],
    ['Alt + Shift + S', t('shortcuts.scan.short')],
    ['Alt + Shift + R', t('shortcuts.tts.short')],
    [settings.keyboard.customShortcuts.jumpToMain, t('shortcuts.main.short')],
    [
      `${settings.keyboard.customShortcuts.nextHeading} / ${settings.keyboard.customShortcuts.nextLandmark}`,
      t('shortcuts.headingsLandmarks.short'),
    ],
    [settings.keyboard.customShortcuts.quickJumpDialog, t('shortcuts.quickJump.short')],
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t('options.overview.statusCard')}
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {settings.enabled ? t('common.active') : t('common.paused')}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {t('options.overview.activePresetLabel')} <strong>{activeProfileLabel}</strong>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t('options.overview.savedReportsCard')}
            </p>
            <p className="mt-1 text-xl font-bold text-brand-700">{reportsCount}</p>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="mt-1 text-xs font-semibold text-brand-700 underline hover:text-brand-800"
            >
              {t('options.overview.viewReportsLink')}
            </button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t('options.overview.overridesCard')}
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">{exceptionsCount}</p>
            <button
              type="button"
              onClick={() => onNavigate('exceptions')}
              className="mt-1 text-xs font-semibold text-brand-700 underline hover:text-brand-800"
            >
              {t('options.overview.manageExceptionsLink')}
            </button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('options.overview.coreControlsTitle')}</CardTitle>
          <CardDescription>{t('options.overview.coreControlsDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Switch
            label={t('options.overview.enableGlobally')}
            description={t('options.overview.enableGloballyDesc')}
            checked={settings.enabled}
            onChange={(val) => void onSetEnabled(val)}
          />
          <Select
            label={t('options.overview.activeProfile')}
            description={t('options.overview.activeProfileDesc')}
            value={settings.activeProfileId}
            options={profiles.map((p) => ({ value: p.id, label: localizeProfile(p).name }))}
            onChange={(id) => void onApplyProfile(id)}
          />
          <Switch
            label={t('options.overview.showToolbar')}
            description={t('options.overview.showToolbarDesc')}
            checked={settings.toolbar.visible}
            onChange={(visible) => void onPatch({ toolbar: { visible } })}
          />
          <Select
            label={t('options.overview.toolbarPosition')}
            value={settings.toolbar.position}
            options={[
              { value: 'bottom-right', label: t('positions.bottom-right') },
              { value: 'bottom-left', label: t('positions.bottom-left') },
              { value: 'top-right', label: t('positions.top-right') },
              { value: 'top-left', label: t('positions.top-left') },
            ]}
            onChange={(pos) => void onPatch({ toolbar: { position: pos as ToolbarPosition } })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('options.overview.shortcutsTitle')}</CardTitle>
          <CardDescription>{t('options.overview.shortcutsDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {shortcutsList.map(([keys, desc]) => (
              <div
                key={keys}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
              >
                <dt className="text-xs text-slate-700">{desc}</dt>
                <dd className="m-0 shrink-0">
                  <kbd
                    dir="ltr"
                    className="rounded bg-white px-2 py-0.5 font-mono text-xs font-semibold text-slate-900 shadow-sm ring-1 ring-slate-300"
                  >
                    {keys}
                  </kbd>
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
};

export const RepairsSection: React.FC<{
  settings: AccessifySettings;
  onPatch: (patch: SettingsPatch) => Promise<void>;
}> = ({ settings, onPatch }) => {
  const { repairs } = settings;
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <Alert tone="info" title={t('options.repairs.ownershipTitle')}>
        {t('options.repairs.ownershipBody')}
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>{t('options.repairs.policyTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Switch
            label={t('options.repairs.enableEngine')}
            description={t('options.repairs.enableEngineDesc')}
            checked={repairs.enabled}
            onChange={(enabled) => void onPatch({ repairs: { enabled } })}
          />
          <Switch
            label={t('options.repairs.autoApply')}
            description={t('options.repairs.autoApplyDesc')}
            checked={repairs.autoApplySafeRepairs}
            onChange={(autoApplySafeRepairs) => void onPatch({ repairs: { autoApplySafeRepairs } })}
          />
          <Switch
            label={t('options.repairs.showAssisted')}
            description={t('options.repairs.showAssistedDesc')}
            checked={repairs.showAssistedSuggestions}
            onChange={(showAssistedSuggestions) =>
              void onPatch({ repairs: { showAssistedSuggestions } })
            }
          />
          <Slider
            label={t('options.repairs.minConfidence')}
            description={t('options.repairs.minConfidenceDesc')}
            value={repairs.minConfidence}
            min={0.5}
            max={1.0}
            step={0.05}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(minConfidence) => void onPatch({ repairs: { minConfidence } })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('options.repairs.rulesTitle')}</CardTitle>
          <CardDescription>{t('options.repairs.rulesDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {REPAIR_RULE_SPECS.map((rule) => (
            <div key={rule.id} className="py-3 first:pt-0 last:pb-0">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <Badge tone={rule.defaultCategory === 'automatic' ? 'success' : 'neutral'}>
                  {t(`components.issueCard.repairability.${rule.defaultCategory}`)}
                </Badge>
                <Badge tone="info">{t('options.repairs.wcagBadge', { wcag: rule.wcag })}</Badge>
              </div>
              <Switch
                label={t(`options.repairs.rules.${rule.id}.name`)}
                description={t(`options.repairs.rules.${rule.id}.summary`)}
                checked={repairs.enabledRules[rule.id]}
                onChange={(checked) =>
                  void onPatch({
                    repairs: { enabledRules: { [rule.id]: checked } },
                  })
                }
              />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};

export const ReportsSection: React.FC<{
  reports: AccessibilityReport[];
  onClearReports: () => Promise<void>;
}> = ({ reports, onClearReports }) => {
  const { t } = useI18n();
  const [selectedOrigin, setSelectedOrigin] = useState<string>(reports[0]?.origin ?? '');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [repairabilityFilter, setRepairabilityFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<string>('violations');
  const [highlightNotice, setHighlightNotice] = useState<{
    tone: 'success' | 'warning';
    text: string;
  } | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const activeReport = useMemo(() => {
    if (reports.length === 0) return null;
    return reports.find((r) => r.origin === selectedOrigin) ?? reports[0] ?? null;
  }, [reports, selectedOrigin]);

  const filteredIssues = useMemo(() => {
    if (!activeReport) return [];
    return activeReport.issues.filter((issue) => {
      if (severityFilter !== 'all' && issue.severity !== severityFilter) return false;
      if (repairabilityFilter !== 'all' && issue.repairability !== repairabilityFilter)
        return false;
      return true;
    });
  }, [activeReport, severityFilter, repairabilityFilter]);

  const filteredNeedsReview = useMemo(() => {
    if (!activeReport) return [];
    return (activeReport.needsReviewIssues ?? []).filter((issue) => {
      if (severityFilter !== 'all' && issue.severity !== severityFilter) return false;
      return true;
    });
  }, [activeReport, severityFilter]);

  const handleHighlightOnPage = async (selector: string): Promise<void> => {
    if (!activeReport) return;
    setHighlightNotice(null);
    const res = await messagingAdapter.sendMessage({
      type: 'HIGHLIGHT_ELEMENT',
      payload: {
        selector,
        origin: activeReport.origin,
      },
    });
    if (res.ok) {
      setHighlightNotice({
        tone: 'success',
        text: t('options.reports.highlightSuccess', { selector }),
      });
    } else {
      setHighlightNotice({
        tone: 'warning',
        text: res.error || t('options.reports.highlightNotFound'),
      });
    }
  };

  const downloadFile = (content: string, filename: string, mimeType: string): void => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportMarkdown = (report: AccessibilityReport): void => {
    const lines = [
      `# Accessify Accessibility Report — ${report.origin}`,
      '',
      `- **Scanned:** ${report.timestamp}`,
      `- **Confirmed Violations:** ${report.totalIssues}`,
      `- **Needs Review (Potential Findings):** ${report.needsReviewCount ?? 0}`,
      `- **Passed Automated Checks:** ${report.passedChecksCount ?? 0}`,
      `- **Applied Repairs:** ${report.fixedCount}`,
      `- **Unresolved Issues:** ${report.unresolvedCount}`,
      '',
      `> ${report.disclaimer}`,
      '',
      ...(report.limitations.notes.length > 0
        ? [
            '## Inspection Boundaries & Limitations',
            ...report.limitations.notes.map((n) => `- ${n}`),
            '',
          ]
        : []),
      '## Detected Issues',
      ...report.issues.map(
        (i) =>
          `- **[${i.severity.toUpperCase()}] ${i.title}** (WCAG ${i.wcagLevel} ${i.wcagCriteria.join(', ')}; ${i.repairability}) — \`${i.selector}\`\n  - ${i.recommendation}`
      ),
      '',
      '## Required Manual Verification',
      ...report.manualVerificationItems.map(
        (m) => `- **${m.title}** (SC ${m.wcagCriterion}): ${m.guidance}`
      ),
    ];
    downloadFile(lines.join('\n'), `accessify-report-${report.id}.md`, 'text/markdown');
  };

  return (
    <div className="space-y-6">
      <Alert tone="warning" title={t('options.reports.disclaimerTitle')}>
        {t('options.reports.disclaimerBody')}
      </Alert>

      {reports.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <h2 className="text-base font-semibold text-slate-900">
              {t('options.reports.emptyTitle')}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
              {t('options.reports.emptyBody')}
            </p>
          </CardContent>
        </Card>
      ) : (
        activeReport && (
          <>
            <Card>
              <CardHeader className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <CardTitle>
                    {t('options.reports.storedTitle', { count: reports.length })}
                  </CardTitle>
                  <CardDescription>{t('options.reports.storedDesc')}</CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadFile(
                        JSON.stringify(activeReport, null, 2),
                        `accessify-report-${activeReport.id}.json`,
                        'application/json'
                      )
                    }
                  >
                    {t('options.reports.exportJson')}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => exportMarkdown(activeReport)}>
                    {t('options.reports.exportMarkdown')}
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => setConfirmClearOpen(true)}>
                    {t('options.reports.clearReports')}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Select
                    label={t('options.reports.scannedOrigin')}
                    value={activeReport.origin}
                    options={reports.map((r) => ({
                      value: r.origin,
                      label: t('options.reports.originOption', {
                        origin: r.origin,
                        count: r.totalIssues,
                      }),
                    }))}
                    onChange={setSelectedOrigin}
                  />
                  <Select
                    label={t('options.reports.filterSeverity')}
                    value={severityFilter}
                    options={[
                      { value: 'all', label: t('options.reports.allSeverities') },
                      { value: 'critical', label: t('components.issueCard.severity.critical') },
                      { value: 'serious', label: t('components.issueCard.severity.serious') },
                      { value: 'moderate', label: t('components.issueCard.severity.moderate') },
                      { value: 'minor', label: t('components.issueCard.severity.minor') },
                    ]}
                    onChange={setSeverityFilter}
                  />
                  <Select
                    label={t('options.reports.filterRepairability')}
                    value={repairabilityFilter}
                    options={[
                      { value: 'all', label: t('options.reports.allCategories') },
                      {
                        value: 'automatic',
                        label: t('components.issueCard.repairability.automatic'),
                      },
                      {
                        value: 'assisted',
                        label: t('components.issueCard.repairability.assisted'),
                      },
                      { value: 'manual', label: t('components.issueCard.repairability.manual') },
                    ]}
                    onChange={setRepairabilityFilter}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-xs text-slate-600">{t('options.reports.totalDetected')}</p>
                    <p className="text-lg font-bold text-slate-900">{activeReport.totalIssues}</p>
                  </div>
                  <div className="rounded-lg bg-blue-50 p-3">
                    <p className="text-xs text-blue-900">{t('options.reports.needsReview')}</p>
                    <p className="text-lg font-bold text-blue-950">
                      {activeReport.needsReviewCount ?? 0}
                    </p>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-3">
                    <p className="text-xs text-emerald-800">{t('options.reports.passedChecks')}</p>
                    <p className="text-lg font-bold text-emerald-950">
                      {activeReport.passedChecksCount ?? 0}
                    </p>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-3">
                    <p className="text-xs text-emerald-800">
                      {t('options.reports.appliedRepairs')}
                    </p>
                    <p className="text-lg font-bold text-emerald-900">{activeReport.fixedCount}</p>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-3">
                    <p className="text-xs text-amber-900">{t('options.reports.unresolved')}</p>
                    <p className="text-lg font-bold text-amber-950">
                      {activeReport.unresolvedCount}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-xs text-slate-600">{t('options.reports.scanDuration')}</p>
                    <p className="text-lg font-bold text-slate-900">{activeReport.durationMs} ms</p>
                  </div>
                </div>

                {activeReport.limitations.notes.length > 0 && (
                  <Alert tone="info" title={t('options.reports.boundariesTitle')}>
                    <ul className="list-disc ps-5 text-xs">
                      {activeReport.limitations.notes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  </Alert>
                )}
              </CardContent>
            </Card>

            {highlightNotice && <Alert tone={highlightNotice.tone}>{highlightNotice.text}</Alert>}

            <div className="space-y-4">
              <Tabs
                ariaLabel={t('options.reports.tabsAria')}
                activeId={activeTab}
                onChange={setActiveTab}
                items={[
                  {
                    id: 'violations',
                    label: t('options.reports.tabViolations', { count: filteredIssues.length }),
                  },
                  {
                    id: 'needs-review',
                    label: t('options.reports.tabNeedsReview', {
                      count: filteredNeedsReview.length,
                    }),
                  },
                  {
                    id: 'manual',
                    label: t('options.reports.tabManual', {
                      count: activeReport.manualVerificationItems.length,
                    }),
                  },
                ]}
              />

              {activeTab === 'violations' && (
                <section
                  role="tabpanel"
                  aria-label={t('options.reports.detectedIssuesAria')}
                  className="space-y-3"
                >
                  {filteredIssues.length === 0 ? (
                    <Card>
                      <CardContent className="text-sm text-slate-600">
                        {t('options.reports.noMatchingIssues')}
                      </CardContent>
                    </Card>
                  ) : (
                    filteredIssues.map((issue) => (
                      <IssueCard
                        key={issue.id}
                        issue={issue}
                        onHighlight={(selector) => void handleHighlightOnPage(selector)}
                      />
                    ))
                  )}
                </section>
              )}

              {activeTab === 'needs-review' && (
                <section
                  role="tabpanel"
                  aria-label={t('options.reports.needsReview')}
                  className="space-y-3"
                >
                  {filteredNeedsReview.length === 0 ? (
                    <Card>
                      <CardContent className="text-sm text-slate-600">
                        {t('options.reports.noNeedsReview')}
                      </CardContent>
                    </Card>
                  ) : (
                    filteredNeedsReview.map((issue) => (
                      <IssueCard
                        key={issue.id}
                        issue={issue}
                        onHighlight={(selector) => void handleHighlightOnPage(selector)}
                      />
                    ))
                  )}
                </section>
              )}

              {activeTab === 'manual' && (
                <Card role="tabpanel">
                  <CardHeader>
                    <CardTitle>{t('options.reports.manualChecklistTitle')}</CardTitle>
                    <CardDescription>{t('options.reports.manualChecklistDesc')}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {activeReport.manualVerificationItems.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                          <Badge tone="info">
                            {t('components.issueCard.sc', { criterion: item.wcagCriterion })}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-slate-700">{item.guidance}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          </>
        )
      )}

      <Dialog
        open={confirmClearOpen}
        title={t('options.reports.clearConfirmTitle')}
        description={t('options.reports.clearConfirmBody')}
        onClose={() => setConfirmClearOpen(false)}
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setConfirmClearOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setConfirmClearOpen(false);
              void onClearReports();
            }}
          >
            {t('options.reports.clearReports')}
          </Button>
        </div>
      </Dialog>
    </div>
  );
};

export const ProfilesSection: React.FC<{
  settings: AccessifySettings;
  profiles: AccessibilityProfile[];
  onApplyProfile: (profileId: string) => Promise<void>;
  onSaveProfile: (profile: AccessibilityProfile) => Promise<void>;
  onDeleteProfile: (profileId: string) => Promise<void>;
  onResetBuiltIn: (profileId: string) => Promise<void>;
  onExportSingleProfile: (profileId: string) => Promise<ProfileExportBundle>;
  onImportSingleProfile: (raw: unknown) => Promise<AccessibilityProfile>;
}> = ({
  settings,
  profiles,
  onApplyProfile,
  onSaveProfile,
  onDeleteProfile,
  onResetBuiltIn,
  onExportSingleProfile,
  onImportSingleProfile,
}) => {
  const { t, localizeProfile } = useI18n();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<AccessibilityProfile | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [snapshotCurrent, setSnapshotCurrent] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [ioNotice, setIoNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(
    null
  );

  const handleExportProfile = async (profileId: string): Promise<void> => {
    setIoNotice(null);
    try {
      const bundle = await onExportSingleProfile(profileId);
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `accessify-profile-${profileId}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setIoNotice({
        tone: 'success',
        text: t('options.profiles.exportedSingleMsg', { name: bundle.profile.name }),
      });
    } catch (error) {
      setIoNotice({
        tone: 'danger',
        text: error instanceof Error ? error.message : t('options.profiles.importFailed'),
      });
    }
  };

  const handleImportProfile = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    setIoNotice(null);
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setIoNotice({ tone: 'danger', text: t('options.privacy.importTooLarge') });
      event.target.value = '';
      return;
    }
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const imported = await onImportSingleProfile(parsed);
      setIoNotice({
        tone: 'success',
        text: t('options.profiles.importedSingleMsg', { name: imported.name }),
      });
    } catch (error) {
      setIoNotice({
        tone: 'danger',
        text: error instanceof Error ? error.message : t('options.profiles.importFailed'),
      });
    }
    event.target.value = '';
  };

  const openCreate = (): void => {
    setEditingProfile(null);
    setName('');
    setDescription('');
    setSnapshotCurrent(true);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (profile: AccessibilityProfile): void => {
    const localized = localizeProfile(profile);
    setEditingProfile(profile);
    setName(localized.name);
    setDescription(localized.description);
    setSnapshotCurrent(false);
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSubmit = async (event: React.SyntheticEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!name.trim()) {
      setFormError(t('options.profiles.nameRequired'));
      return;
    }

    try {
      if (editingProfile) {
        const updated: AccessibilityProfile = {
          ...editingProfile,
          name: name.trim(),
          description: description.trim() || editingProfile.description,
          settings: snapshotCurrent
            ? extractSettingsPatchFromSettings(settings)
            : editingProfile.settings,
        };
        await onSaveProfile(updated);
      } else {
        const created = createCustomProfile({
          name: name.trim(),
          description: description.trim() || t('options.profiles.defaultCustomDesc'),
          settings: extractSettingsPatchFromSettings(settings),
        });
        await onSaveProfile(created);
      }
      setDialogOpen(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : t('options.profiles.saveFailed'));
    }
  };

  return (
    <div className="space-y-6">
      {ioNotice && <Alert tone={ioNotice.tone}>{ioNotice.text}</Alert>}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-600">{t('options.profiles.intro')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50 focus-within:ring-2 focus-within:ring-brand-600 focus-within:ring-offset-2">
            <span>{t('options.profiles.importButton')}</span>
            <input
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={(e) => void handleImportProfile(e)}
            />
          </label>
          <Button onClick={openCreate}>{t('options.profiles.createButton')}</Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {profiles.map((profile) => (
          <ProfileCard
            key={profile.id}
            profile={profile}
            active={settings.activeProfileId === profile.id}
            onSelect={(id) => void onApplyProfile(id)}
            onEdit={openEdit}
            onExport={(id) => void handleExportProfile(id)}
            onDelete={!profile.isBuiltIn ? (id) => void onDeleteProfile(id) : undefined}
            onReset={profile.isBuiltIn ? (id) => void onResetBuiltIn(id) : undefined}
          />
        ))}
      </div>

      <Dialog
        open={dialogOpen}
        title={
          editingProfile
            ? t('options.profiles.editDialogTitle', {
                name: localizeProfile(editingProfile).name,
              })
            : t('options.profiles.createDialogTitle')
        }
        description={t('options.profiles.dialogDesc')}
        onClose={() => setDialogOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && <Alert tone="danger">{formError}</Alert>}
          <div>
            <label
              htmlFor="profile-name-input"
              className="block text-sm font-medium text-slate-900"
            >
              {t('options.profiles.nameLabel')}
            </label>
            <input
              id="profile-name-input"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('options.profiles.namePlaceholder')}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600"
            />
          </div>
          <div>
            <label
              htmlFor="profile-desc-input"
              className="block text-sm font-medium text-slate-900"
            >
              {t('options.profiles.descLabel')}
            </label>
            <textarea
              id="profile-desc-input"
              rows={3}
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('options.profiles.descPlaceholder')}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600"
            />
          </div>
          {editingProfile && (
            <Switch
              label={t('options.profiles.overwriteSwitch')}
              checked={snapshotCurrent}
              onChange={setSnapshotCurrent}
            />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit">{t('options.profiles.saveButton')}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};

export const ExceptionsSection: React.FC<{
  websitePreferences: Record<string, WebsitePreference>;
  profiles: AccessibilityProfile[];
  onSavePreference: (pref: WebsitePreference) => Promise<void>;
  onRemovePreference: (origin: string) => Promise<void>;
}> = ({ websitePreferences, profiles, onSavePreference, onRemovePreference }) => {
  const { t, localizeProfile } = useI18n();
  const [rawOriginInput, setRawOriginInput] = useState('');
  const [siteEnabled, setSiteEnabled] = useState(false);
  const [siteProfileId, setSiteProfileId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const entries = Object.values(websitePreferences).sort((a, b) =>
    a.origin.localeCompare(b.origin)
  );

  const handleAdd = async (event: React.SyntheticEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(null);
    const trimmed = rawOriginInput.trim();
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const origin = extractOrigin(withScheme);
    if (!origin) {
      setError(t('options.exceptions.originInvalid'));
      return;
    }

    await onSavePreference({
      origin,
      enabled: siteEnabled,
      profileId: siteProfileId || undefined,
      disabledRules: [],
      updatedAt: new Date().toISOString(),
    });
    setRawOriginInput('');
    setSiteProfileId('');
  };

  return (
    <div className="space-y-6">
      <Alert tone="info" title={t('options.exceptions.privacyTitle')}>
        {t('options.exceptions.privacyBody')}
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>{t('options.exceptions.addTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleAdd(e)} className="space-y-4">
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="site-origin-input"
                  className="block text-sm font-medium text-slate-900"
                >
                  {t('options.exceptions.originLabel')}
                </label>
                <input
                  id="site-origin-input"
                  type="text"
                  dir="ltr"
                  required
                  value={rawOriginInput}
                  onChange={(e) => setRawOriginInput(e.target.value)}
                  placeholder={t('options.exceptions.originPlaceholder')}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </div>
              <Select
                label={t('options.exceptions.siteProfileLabel')}
                value={siteProfileId}
                options={[
                  { value: '', label: t('options.exceptions.useGlobalProfile') },
                  ...profiles.map((p) => ({ value: p.id, label: localizeProfile(p).name })),
                ]}
                onChange={setSiteProfileId}
              />
            </div>
            <Switch
              label={t('options.exceptions.enableOnSite')}
              description={t('options.exceptions.enableOnSiteDesc')}
              checked={siteEnabled}
              onChange={setSiteEnabled}
            />
            <Button type="submit">{t('options.exceptions.saveRule')}</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            {t('options.exceptions.configuredTitle', { count: entries.length })}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <p className="text-sm text-slate-600">{t('options.exceptions.empty')}</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {entries.map((pref) => {
                const matchedProfile = pref.profileId
                  ? profiles.find((p) => p.id === pref.profileId)
                  : undefined;
                const profileLabel = matchedProfile
                  ? localizeProfile(matchedProfile).name
                  : pref.profileId;

                const toggleRuleDisabled = (ruleId: RepairRuleId, disabled: boolean): void => {
                  const next = disabled
                    ? Array.from(new Set([...pref.disabledRules, ruleId]))
                    : pref.disabledRules.filter((id) => id !== ruleId);
                  void onSavePreference({
                    ...pref,
                    disabledRules: next,
                    updatedAt: new Date().toISOString(),
                  });
                };

                return (
                  <li key={pref.origin} className="space-y-2.5 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p dir="ltr" className="text-sm font-semibold text-slate-900">
                          {pref.origin}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          <Badge tone={pref.enabled ? 'success' : 'danger'}>
                            {pref.enabled ? t('common.enabled') : t('common.disabled')}
                          </Badge>
                          {profileLabel && (
                            <Badge tone="info">
                              {t('options.exceptions.profileBadge', { name: profileLabel })}
                            </Badge>
                          )}
                          {pref.disabledRules.length > 0 && (
                            <Badge tone="warning">
                              {t('options.exceptions.disabledRulesBadge', {
                                count: pref.disabledRules.length,
                              })}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void onSavePreference({
                              ...pref,
                              enabled: !pref.enabled,
                              updatedAt: new Date().toISOString(),
                            })
                          }
                        >
                          {pref.enabled ? t('common.disable') : t('common.enable')}
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => void onRemovePreference(pref.origin)}
                        >
                          {t('common.remove')}
                        </Button>
                      </div>
                    </div>

                    <details className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                      <summary className="cursor-pointer text-xs font-semibold text-slate-700">
                        {t('options.exceptions.disabledRulesSummary', {
                          count: pref.disabledRules.length,
                        })}
                      </summary>
                      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                        {REPAIR_RULE_SPECS.map((rule) => {
                          const isDisabled = pref.disabledRules.includes(rule.id);
                          return (
                            <label
                              key={rule.id}
                              className="flex cursor-pointer items-center gap-2 rounded bg-white px-2.5 py-1.5 text-xs text-slate-800 ring-1 ring-slate-200"
                            >
                              <input
                                type="checkbox"
                                checked={isDisabled}
                                onChange={(e) => toggleRuleDisabled(rule.id, e.target.checked)}
                                className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
                              />
                              <span className="truncate">
                                {t(`options.repairs.rules.${rule.id}.name`)}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

const MAX_IMPORT_FILE_BYTES = 1_048_576; // 1 MB safety limit

export const PrivacySection: React.FC<{
  settings: AccessifySettings;
  customProfilesCount: number;
  sitesCount: number;
  reportsCount: number;
  onPatch: (patch: SettingsPatch) => Promise<void>;
  onExportBundle: () => Promise<SettingsExportBundle>;
  onImportBundle: (raw: unknown) => Promise<{ profilesCount: number; sitesCount: number }>;
  onResetAll: () => Promise<void>;
  onClearAllData: () => Promise<void>;
}> = ({
  settings,
  customProfilesCount,
  sitesCount,
  reportsCount,
  onPatch,
  onExportBundle,
  onImportBundle,
  onResetAll,
  onClearAllData,
}) => {
  const { locale, setLocale, t } = useI18n();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'reset' | 'delete' | null>(null);
  const [diagnostics, setDiagnostics] = useState<LocalDataDiagnostics | null>(null);

  const refreshDiagnostics = (): void => {
    void getLocalDataDiagnostics().then((info) => setDiagnostics(info));
  };

  useEffect(() => {
    refreshDiagnostics();
  }, [customProfilesCount, sitesCount, reportsCount]);

  const handleExport = async (): Promise<void> => {
    setErrorMessage(null);
    const bundle = await onExportBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'accessify-settings.json';
    link.click();
    URL.revokeObjectURL(url);
    setStatusMessage(t('options.privacy.exportedMsg'));
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    setStatusMessage(null);
    setErrorMessage(null);
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setErrorMessage(t('options.privacy.importTooLarge'));
      event.target.value = '';
      return;
    }
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const summary = await onImportBundle(parsed);
      setStatusMessage(
        t('options.privacy.importedMsg', {
          profilesCount: summary.profilesCount,
          sitesCount: summary.sitesCount,
        })
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? t('options.privacy.invalidImport', { reason: error.message })
          : t('options.privacy.invalidImportGeneric')
      );
    }
    event.target.value = '';
  };

  return (
    <div className="space-y-6">
      {statusMessage && <Alert tone="success">{statusMessage}</Alert>}
      {errorMessage && <Alert tone="danger">{errorMessage}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>{t('options.privacy.languageTitle')}</CardTitle>
          <CardDescription>{t('options.privacy.languageDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Select
            label={t('common.language')}
            value={locale}
            options={SUPPORTED_LOCALES.map((opt) => ({ value: opt.code, label: opt.label }))}
            onChange={(next) => void setLocale(next as SupportedLocale)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('options.privacy.guaranteesTitle')}</CardTitle>
          <CardDescription>{t('options.privacy.guaranteesDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1.5 ps-5 text-sm text-slate-700">
            <li>{t('options.privacy.bullet1')}</li>
            <li>{t('options.privacy.bullet2')}</li>
            <li>{t('options.privacy.bullet3')}</li>
            <li>{t('options.privacy.bullet4')}</li>
            <li>{t('options.privacy.bullet5', { version: settings.schemaVersion })}</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>{t('options.privacy.inspectorTitle')}</CardTitle>
            <CardDescription>{t('options.privacy.inspectorDesc')}</CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={refreshDiagnostics}>
            {t('options.privacy.inspectorRefresh')}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-600">{t('options.privacy.storageBytes')}</p>
              <p className="mt-0.5 text-base font-bold text-slate-900">
                {diagnostics ? `${(diagnostics.bytesInUse / 1024).toFixed(1)} KB` : '—'}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-600">{t('options.privacy.storedRecords')}</p>
              <p className="mt-0.5 text-sm font-bold text-slate-900">
                {t('options.privacy.storedRecordsValue', {
                  profiles: customProfilesCount,
                  sites: sitesCount,
                  reports: reportsCount,
                })}
              </p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3">
              <p className="text-xs text-emerald-800">{t('options.privacy.historyEntries')}</p>
              <p className="mt-0.5 text-base font-bold text-emerald-950">0</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-600">{t('options.privacy.grantedPermissions')}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {(diagnostics?.permissions.length
                  ? diagnostics.permissions
                  : ['storage', 'activeTab']
                ).map((perm) => (
                  <Badge key={perm} tone="info">
                    {perm}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-600">{t('options.privacy.permissionsExplainer')}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('options.privacy.reportStorageTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Switch
            label={t('options.privacy.storeLocally')}
            description={t('options.privacy.storeLocallyDesc')}
            checked={settings.privacy.storeReportsLocally}
            onChange={(storeReportsLocally) => void onPatch({ privacy: { storeReportsLocally } })}
          />
          <Slider
            label={t('options.privacy.maxReports')}
            value={settings.privacy.maxStoredReports}
            min={1}
            max={50}
            step={1}
            formatValue={(v) => t('options.privacy.sitesCount', { count: v })}
            onChange={(maxStoredReports) => void onPatch({ privacy: { maxStoredReports } })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('options.privacy.backupTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={() => void handleExport()}>
            {t('options.privacy.exportJson')}
          </Button>
          <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50 focus-within:ring-2 focus-within:ring-brand-600 focus-within:ring-offset-2">
            <span>{t('options.privacy.importJson')}</span>
            <input
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={(e) => void handleImportFile(e)}
            />
          </label>
          <Button variant="outline" onClick={() => setConfirmAction('reset')}>
            {t('options.privacy.resetDefaults')}
          </Button>
          <Button variant="danger" onClick={() => setConfirmAction('delete')}>
            {t('options.privacy.deleteAllData')}
          </Button>
        </CardContent>
      </Card>

      <Dialog
        open={confirmAction !== null}
        title={
          confirmAction === 'delete'
            ? t('options.privacy.confirmDeleteTitle')
            : t('options.privacy.confirmResetTitle')
        }
        description={
          confirmAction === 'delete'
            ? t('options.privacy.confirmDeleteBody')
            : t('options.privacy.confirmResetBody')
        }
        onClose={() => setConfirmAction(null)}
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setConfirmAction(null)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant={confirmAction === 'delete' ? 'danger' : 'primary'}
            onClick={() => {
              const action = confirmAction;
              setConfirmAction(null);
              if (action === 'delete') {
                void onClearAllData().then(() => setStatusMessage(t('options.privacy.clearedMsg')));
              } else if (action === 'reset') {
                void onResetAll().then(() => setStatusMessage(t('options.privacy.resetMsg')));
              }
            }}
          >
            {confirmAction === 'delete'
              ? t('options.privacy.deleteAllData')
              : t('options.privacy.resetDefaults')}
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
