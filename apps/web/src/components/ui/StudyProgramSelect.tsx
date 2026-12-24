import { STUDY_PROGRAMS } from '@espyro/shared';
import { Select } from './Input';

const LEVELS = [
  ['D3', 'Diploma 3'],
  ['STr', 'Sarjana Terapan'],
  ['S2', 'Magister Terapan'],
  ['S3', 'Doktor Terapan'],
] as const;

export function StudyProgramSelect({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  // Accounts from before the program list hold a class name, which has no option of its own.
  const selected = (STUDY_PROGRAMS as readonly string[]).includes(value) ? value : '';
  return (
    <Select id={id} label="Prodi" required value={selected} onChange={(e) => onChange(e.target.value)}>
      <option value="" disabled>
        Pilih prodi
      </option>
      {LEVELS.map(([prefix, label]) => (
        <optgroup key={prefix} label={label}>
          {STUDY_PROGRAMS.filter((p) => p.startsWith(`${prefix} `)).map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </optgroup>
      ))}
    </Select>
  );
}
