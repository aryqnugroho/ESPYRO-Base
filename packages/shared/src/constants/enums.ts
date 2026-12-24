export const USER_ROLES = ['LEADER', 'DIVISION_LEADER', 'MEMBER'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const STUDY_PROGRAMS = [
  'D3 Teknik Elektronika',
  'D3 Teknik Telekomunikasi',
  'D3 Teknik Elektro Industri',
  'D3 Teknik Informatika',
  'D3 Teknologi Multimedia dan Broadcasting',
  'STr Teknik Elektronika',
  'STr Teknik Telekomunikasi',
  'STr Teknik Elektro Industri',
  'STr Teknologi Rekayasa Internet',
  'STr Teknologi Rekayasa Keselamatan K3',
  'STr Teknik Informatika',
  'STr Teknik Komputer',
  'STr Sains Data Terapan',
  'STr Teknik Mekatronika',
  'STr Sistem Pembangkit Energi',
  'STr Teknologi Rekayasa Perancangan Manufaktur',
  'STr Teknologi Game',
  'STr Teknologi Rekayasa Multimedia',
  'STr Bisnis Digital',
  'S2 Teknik Elektro',
  'S2 Teknik Informatika Dan Komputer',
  'S3 Sistem Siber Fisik',
] as const;
export type StudyProgram = (typeof STUDY_PROGRAMS)[number];

export const TAG_CATEGORIES = ['SEASON', 'TOPIC'] as const;
export type TagCategory = (typeof TAG_CATEGORIES)[number];

export const NOTE_STATUSES = ['DRAFT', 'IN_PROGRESS', 'VERIFIED', 'NEEDS_REVIEW'] as const;
export type NoteStatus = (typeof NOTE_STATUSES)[number];

export const AIRFRAME_STATUSES = ['OPERATIONAL', 'MAINTENANCE', 'RETIRED'] as const;
export type AirframeStatus = (typeof AIRFRAME_STATUSES)[number];

export const BATTERY_CHEMISTRIES = ['LI_ION', 'LI_PO'] as const;
export type BatteryChemistry = (typeof BATTERY_CHEMISTRIES)[number];

export const BATTERY_CHARGE_STATES = ['CHARGED', 'STORAGE', 'NEEDS_CHARGE', 'IN_FLIGHT'] as const;
export type BatteryChargeState = (typeof BATTERY_CHARGE_STATES)[number];

export const BATTERY_HEALTH_STATUSES = ['HEALTHY', 'PRACTICE_ONLY', 'NEEDS_CHECK', 'RETIRED'] as const;
export type BatteryHealthStatus = (typeof BATTERY_HEALTH_STATUSES)[number];

export const BATTERY_ACTION_TYPES = [
  'CHARGE_FULL',
  'STORAGE_CHARGE',
  'DISCHARGE_BENCH',
  'INSPECTION',
  'FLIGHT_USAGE',
] as const;
export type BatteryActionType = (typeof BATTERY_ACTION_TYPES)[number];

export const FLIGHT_STATUSES = ['IN_FLIGHT', 'COMPLETED'] as const;
export type FlightStatus = (typeof FLIGHT_STATUSES)[number];

export const DROPPING_RESULTS = ['NONE', 'TEPAT', 'MELESET'] as const;
export type DroppingResult = (typeof DROPPING_RESULTS)[number];

export const FLIGHT_DATA_SOURCES = ['MANUAL', 'BIN_PARSED', 'TLOG_PARSED'] as const;
export type FlightDataSource = (typeof FLIGHT_DATA_SOURCES)[number];

export const UPLOAD_PURPOSES = ['FLIGHT_LOG', 'NOTE_ATTACHMENT', 'NOTE_IMAGE'] as const;
export type UploadPurpose = (typeof UPLOAD_PURPOSES)[number];
