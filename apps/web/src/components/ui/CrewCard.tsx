import type { ReactNode } from 'react';
import type { AuthUserDTO } from '@espyro/shared';
import { Corners, Star } from './AviationMotifs';
import { Reticle } from './Reticle';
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

export function CrewCard({
  member,
  actions,
}: {
  member: AuthUserDTO;
  actions?: ReactNode;
}) {
  return (
    <Reticle className="flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 border-b border-chart bg-strip px-4 py-2 font-mono text-xs font-medium tracking-[0.1em] text-navy">
          <span className="inline-flex items-center gap-1.5">
            <Star size={10} />
            <span>ESPYRO / CREW ID</span>
          </span>
          <div className="flex items-center gap-1.5">
            {!member.isActive && <StatusChip tone="danger">Archived</StatusChip>}
            <StatusChip tone={member.role === 'LEADER' ? 'navy' : 'neutral'}>
              {member.role === 'LEADER' ? 'Leader' : 'Member'}
            </StatusChip>
          </div>
        </div>

        <div className="grid grid-cols-[56px_1fr] items-center gap-3.5 p-4">
          <div className="relative grid aspect-square place-items-center border border-chart bg-strip font-display text-base font-semibold text-navy">
            <Corners className="inset-1 text-navy/60" />
            {getMonogram(member.fullName)}
          </div>
          <div className="min-w-0">
            <h3 className="truncate font-display text-base font-semibold text-hangar">{member.fullName}</h3>
            <p className="mt-0.5 truncate font-mono text-xs text-muted">@{member.username}</p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-chart px-4 py-3 text-xs">
          <div>
            <dt className="font-mono text-xs text-muted uppercase">NRP</dt>
            <dd className="m-0 font-mono text-sm font-medium text-ink tabular-nums">{member.nrp}</dd>
          </div>
          <div>
            <dt className="font-mono text-xs text-muted uppercase">Divisi</dt>
            <dd className="m-0 text-sm font-medium text-ink">{member.divisionName}</dd>
          </div>
          <div>
            <dt className="font-mono text-xs text-muted uppercase">Kelas</dt>
            <dd className="m-0 text-sm text-body">{member.className}</dd>
          </div>
          <div>
            <dt className="font-mono text-xs text-muted uppercase">Angkatan</dt>
            <dd className="m-0 font-mono text-sm text-body tabular-nums">{member.batchYear}</dd>
          </div>
        </dl>
      </div>
      {actions && <div className="flex flex-wrap gap-2 border-t border-chart px-4 py-3">{actions}</div>}
    </Reticle>
  );
}
