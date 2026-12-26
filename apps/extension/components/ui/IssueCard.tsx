import React from 'react';
import type { AccessibilityIssue } from '@accessify/core';
import { useI18n } from '../../i18n';
import { Badge } from './Badge';
import { Button } from './Button';

export interface IssueCardProps {
  issue: AccessibilityIssue;
  onHighlight?: (selector: string) => void;
}

const SEVERITY_TONES = {
  critical: 'danger',
  serious: 'danger',
  moderate: 'warning',
  minor: 'info',
} as const;

export const IssueCard: React.FC<IssueCardProps> = ({ issue, onHighlight }) => {
  const { t } = useI18n();

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={SEVERITY_TONES[issue.severity]}>
            {t(`components.issueCard.severity.${issue.severity}`).toUpperCase()}
          </Badge>
          <Badge tone="neutral">{t('components.issueCard.wcag', { level: issue.wcagLevel })}</Badge>
          {issue.wcagCriteria.map((criterion) => (
            <Badge key={criterion} tone="info">
              {t('components.issueCard.sc', { criterion })}
            </Badge>
          ))}
          <Badge tone={issue.repairability === 'automatic' ? 'success' : 'neutral'}>
            {t(`components.issueCard.repairability.${issue.repairability}`)}
          </Badge>
          {issue.repaired && <Badge tone="success">{t('components.issueCard.repaired')}</Badge>}
        </div>
        <span className="text-xs font-medium text-slate-500">{issue.source}</span>
      </div>

      <h3 className="mt-2.5 text-sm font-semibold text-slate-900">{issue.title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-slate-700">{issue.description}</p>
      <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-800">
        <strong className="font-semibold text-slate-900">
          {t('components.issueCard.recommendation')}
        </strong>{' '}
        {issue.recommendation}
      </p>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <code
          dir="ltr"
          className="max-w-full truncate rounded bg-slate-100 px-2 py-0.5 font-mono text-slate-800"
        >
          {issue.selector || t('components.issueCard.document')}
        </code>
        <div className="flex items-center gap-2">
          {issue.selector && onHighlight && (
            <Button size="sm" variant="outline" onClick={() => onHighlight(issue.selector)}>
              {t('components.issueCard.highlightOnPage')}
            </Button>
          )}
          {issue.manualVerificationRequired && (
            <span className="font-medium text-amber-800">
              {t('components.issueCard.manualVerification')}
            </span>
          )}
        </div>
      </div>
    </article>
  );
};
