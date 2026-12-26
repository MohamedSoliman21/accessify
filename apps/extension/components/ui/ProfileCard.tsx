import React from 'react';
import type { AccessibilityProfile } from '@accessify/core';
import { useI18n } from '../../i18n';
import { Badge } from './Badge';
import { Button } from './Button';

export interface ProfileCardProps {
  profile: AccessibilityProfile;
  active: boolean;
  onSelect: (profileId: string) => void;
  onEdit?: (profile: AccessibilityProfile) => void;
  onExport?: (profileId: string) => void;
  onDelete?: (profileId: string) => void;
  onReset?: (profileId: string) => void;
}

export const ProfileCard: React.FC<ProfileCardProps> = ({
  profile,
  active,
  onSelect,
  onEdit,
  onExport,
  onDelete,
  onReset,
}) => {
  const { t, localizeProfile } = useI18n();
  const localized = localizeProfile(profile);

  return (
    <article
      className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
        active
          ? 'border-brand-600 bg-brand-50/40 ring-1 ring-brand-600'
          : 'border-slate-200 bg-white hover:border-slate-300'
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">{localized.name}</h3>
          <div className="flex items-center gap-1.5">
            {profile.isBuiltIn ? (
              <Badge tone="neutral">{t('profiles.badges.builtIn')}</Badge>
            ) : (
              <Badge tone="info">{t('profiles.badges.custom')}</Badge>
            )}
            {active && <Badge tone="success">{t('profiles.badges.active')}</Badge>}
          </div>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">{localized.description}</p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={active ? 'secondary' : 'primary'}
          onClick={() => onSelect(profile.id)}
        >
          {active ? t('profiles.actions.reapply') : t('profiles.actions.apply')}
        </Button>
        {onEdit && (
          <Button size="sm" variant="outline" onClick={() => onEdit(profile)}>
            {t('common.edit')}
          </Button>
        )}
        {onExport && (
          <Button size="sm" variant="outline" onClick={() => onExport(profile.id)}>
            {t('profiles.actions.exportJson')}
          </Button>
        )}
        {profile.isBuiltIn && onReset && (
          <Button size="sm" variant="ghost" onClick={() => onReset(profile.id)}>
            {t('profiles.actions.resetDefault')}
          </Button>
        )}
        {!profile.isBuiltIn && onDelete && (
          <Button size="sm" variant="danger" onClick={() => onDelete(profile.id)}>
            {t('common.delete')}
          </Button>
        )}
      </div>
    </article>
  );
};
