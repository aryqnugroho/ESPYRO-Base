import { z } from 'zod';
import { STUDY_PROGRAMS, USER_ROLES } from '../constants/enums.js';

export const usernameField = z
  .string()
  .trim()
  .min(3, 'Username minimal 3 karakter.')
  .max(32, 'Username maksimal 32 karakter.')
  .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh huruf, angka, titik, garis bawah, atau strip.')
  .transform((v) => v.toLowerCase());

export const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, 'Username wajib diisi.')
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Password wajib diisi.'),
});
export type LoginInput = z.infer<typeof loginSchema>;

const studyProgramField = z.enum(STUDY_PROGRAMS, { message: 'Pilih prodi dari daftar.' });

const accountFields = {
  fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(120),
  username: usernameField,
  nrp: z.string().trim().min(3, 'NRP minimal 3 karakter.').max(32),
  studyProgram: studyProgramField,
  batchYear: z.coerce.number().int().min(2015, 'Angkatan tidak valid.').max(2099, 'Angkatan tidak valid.'),
  password: z.string().min(8, 'Password minimal 8 karakter.').max(128),
};

export const registerSchema = z.object({
  token: z.string().trim().min(1, 'Token undangan wajib ada.'),
  ...accountFields,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const createDivisionLeaderSchema = z.object({
  ...accountFields,
  divisionId: z.string().uuid('Pilih divisi yang valid.'),
});
export type CreateDivisionLeaderInput = z.infer<typeof createDivisionLeaderSchema>;

export const createInviteSchema = z.object({
  expiresInHours: z.coerce.number().int().min(1).max(2160).default(168),
  maxUses: z.coerce.number().int().positive().max(500).nullable().default(1),
});
export type CreateInviteInput = z.infer<typeof createInviteSchema>;

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    studyProgram: studyProgramField.optional(),
    batchYear: z.coerce.number().int().min(2015).max(2099).optional(),
    currentPassword: z.string().min(1).optional(),
    newPassword: z.string().min(8, 'Password baru minimal 8 karakter.').max(128).optional(),
  })
  .refine((val) => !val.newPassword || Boolean(val.currentPassword), {
    message: 'Password saat ini wajib diisi untuk mengganti password.',
    path: ['currentPassword'],
  });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const updateUserRoleSchema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('LEADER') }),
  z.object({ role: z.literal('MEMBER') }),
  z.object({ role: z.literal('DIVISION_LEADER'), divisionId: z.string().uuid('Pilih divisi yang valid.') }),
]);
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;

export const updateUserActiveSchema = z.object({
  isActive: z.boolean(),
});
export type UpdateUserActiveInput = z.infer<typeof updateUserActiveSchema>;

export interface AuthUserDTO {
  id: string;
  username: string;
  email: string | null;
  fullName: string;
  nrp: string;
  /** Plain string: accounts created before the program list may still hold an old class name. */
  studyProgram: string;
  batchYear: number;
  /** Set only for DIVISION_LEADER: the division they lead. */
  divisionId: string | null;
  divisionName: string | null;
  role: (typeof USER_ROLES)[number];
  isActive: boolean;
  createdAt: string;
}

export interface CachedUserAttribution {
  id: string;
  username: string;
  fullName: string;
  role: (typeof USER_ROLES)[number];
  divisionId: string | null;
  divisionName: string | null;
}

/** Leader manages every division, a division leader only their own. */
export function canManageDivision(
  user: Pick<AuthUserDTO, 'role' | 'divisionId'> | null | undefined,
  divisionId: string,
): boolean {
  return user?.role === 'LEADER' || (user?.role === 'DIVISION_LEADER' && user.divisionId === divisionId);
}
