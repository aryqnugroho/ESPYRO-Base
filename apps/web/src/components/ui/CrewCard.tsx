import type { ReactNode } from 'react';
import { enumLabel, type AuthUserDTO, type UserRole } from '@espyro/shared';
import { StatusChip } from './StatusChip';

function getMonogram(name: string): string {
  const words = name
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^(Ir\.|Moh\.|Mochammad|Muhammad)\s+/i, '')
    .trim()
    .split(/[\s,]+/)
    .map((w) => w.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);
  if (words.length === 0) return 'ES';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ''}${words[words.length - 1]![0] ?? ''}`.toUpperCase();
}

// The role is also written out, so the color is only a faster way to find the leaders
const MONOGRAM_TONE: Record<UserRole, string> = {
  LEADER: 'bg-signal text-ink',
  DIVISION_LEADER: 'bg-navy text-surface',
  MEMBER: 'bg-haze text-hangar',
};

export function CrewCard({
  member,
  actions,
}: {
  member: AuthUserDTO;
  actions?: ReactNode;
}) {
  return (
    <div className="panel flex flex-col p-5">
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className={`grid size-14 shrink-0 place-items-center rounded-full font-display text-lg font-semibold ${MONOGRAM_TONE[member.role]}`}
        >
          {getMonogram(member.fullName)}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base leading-snug font-semibold break-words text-hangar">{member.fullName}</h3>
          <p className="mt-0.5 text-sm text-body">
            {enumLabel(member.role)}
            {member.divisionName && `, ${member.divisionName}`}
          </p>
          <p className="truncate font-mono text-xs leading-5 text-muted">@{member.username}</p>
        </div>
        {!member.isActive && <StatusChip tone="neutral">Archived</StatusChip>}
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-3 gap-y-3 rounded-field bg-paper p-4 text-sm">
        <div>
          <dt className="text-[13px] text-muted">NRP</dt>
          <dd className="m-0 font-mono text-[13px] leading-5 font-medium text-ink tabular-nums">{member.nrp}</dd>
        </div>
        <div>
          <dt className="text-[13px] text-muted">Angkatan</dt>
          <dd className="m-0 font-medium text-ink tabular-nums">{member.batchYear}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[13px] text-muted">Prodi</dt>
          <dd className="m-0 font-medium text-ink">{member.studyProgram}</dd>
        </div>
      </dl>
      {actions && <div className="mt-auto flex flex-wrap items-end gap-2 pt-4">{actions}</div>}
    </div>
  );
}
