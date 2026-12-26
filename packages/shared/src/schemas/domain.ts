import { z } from 'zod';
import {
  AIRFRAME_STATUSES,
  BATTERY_ACTION_TYPES,
  BATTERY_CHARGE_STATES,
  BATTERY_CHEMISTRIES,
  BATTERY_HEALTH_STATUSES,
  DROPPING_RESULTS,
  FLIGHT_DATA_SOURCES,
  NOTE_STATUSES,
  TAG_CATEGORIES,
  UPLOAD_PURPOSES,
} from '../constants/enums.js';

// Taxonomy & Settings
export const divisionSchema = z.object({
  name: z.string().trim().min(1).max(80),
  code: z.string().trim().min(1).max(16).toUpperCase(),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const subteamSchema = z.object({
  name: z.string().trim().min(1).max(80),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const tagSchema = z.object({
  name: z.string().trim().min(1).max(60),
  category: z.enum(TAG_CATEGORIES),
  isActive: z.boolean().default(true),
});

export const motorSchema = z.object({
  name: z.string().trim().min(1).max(100),
  specsJson: z.record(z.unknown()).default({}),
  isActive: z.boolean().default(true),
});

export const propellerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  specsJson: z.record(z.unknown()).default({}),
  isActive: z.boolean().default(true),
});

export const airframeSchema = z.object({
  regCode: z.string().trim().min(1).max(40).toUpperCase(),
  name: z.string().trim().min(1).max(120),
  divisionId: z.string().uuid(),
  defaultMotorId: z.string().uuid().nullable().optional(),
  defaultPropellerId: z.string().uuid().nullable().optional(),
  status: z.enum(AIRFRAME_STATUSES).default('OPERATIONAL'),
  specsJson: z.record(z.unknown()).default({}),
});

export const checklistTemplateSchema = z.object({
  divisionId: z.string().uuid().nullable().optional(),
  label: z.string().trim().min(1).max(200),
  section: z.string().trim().max(60).default(''),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isRequired: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export const noteTemplateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(400).default(''),
  contentJson: z.array(z.record(z.unknown())).default([]),
  isActive: z.boolean().default(true),
});

export const referenceCategorySchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(400).default(''),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const referenceSchema = z.object({
  categoryId: z.string().uuid(),
  divisionId: z.string().uuid().nullable().optional(),
  subteamId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(200),
  externalUrl: z.string().trim().url('Masukkan URL yang valid.'),
  sourceName: z.string().trim().min(1).max(100).default(''),
  internalNotes: z.string().default(''),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

// Batteries
export const createBatterySchema = z.object({
  packCode: z.string().trim().min(1).max(40).toUpperCase(),
  chemistry: z.enum(BATTERY_CHEMISTRIES),
  cellConfig: z.string().trim().min(2).max(20).toUpperCase(),
  ratedCapacityMah: z.coerce.number().int().positive().max(200000),
  purchaseDate: z.string().trim().min(1).nullable().optional(),
  chargeState: z.enum(BATTERY_CHARGE_STATES).default('STORAGE'),
  healthStatus: z.enum(BATTERY_HEALTH_STATUSES).default('HEALTHY'),
  notes: z.string().max(1000).default(''),
});

export const updateBatterySchema = createBatterySchema.partial();

export const createBatteryLogSchema = z.object({
  clientUuid: z.string().uuid().optional(),
  actionType: z.enum(BATTERY_ACTION_TYPES).refine((t) => t !== 'FLIGHT_USAGE', {
    message: 'FLIGHT_USAGE hanya dibuat otomatis dari penyelesaian Flight Log.',
  }),
  manualCycle: z.boolean().default(false),
  voltageEnd: z.coerce.number().min(0).max(120).nullable().optional(),
  cellVoltages: z.array(z.coerce.number().min(0).max(5)).nullable().optional(),
  irMohm: z.array(z.coerce.number().min(0).max(500)).nullable().optional(),
  rechargedMah: z.coerce.number().int().min(0).max(250000).nullable().optional(),
  notes: z.string().max(1000).default(''),
});

// Flight Logs
export const preflightChecklistEntrySchema = z.object({
  label: z.string().min(1),
  checked: z.boolean(),
  required: z.boolean().default(true),
});

export const preflightSchema = z.object({
  clientUuid: z.string().uuid().optional(),
  airframeId: z.string().uuid(),
  batteryId: z.string().uuid(),
  motorId: z.string().uuid().nullable().optional(),
  propellerId: z.string().uuid().nullable().optional(),
  missionTitle: z.string().trim().min(1).max(160),
  flightDate: z.string().trim().min(1),
  voltagePreTakeoff: z.coerce.number().min(0).max(120),
  preflightChecklist: z.array(preflightChecklistEntrySchema).default([]),
  flightNotes: z.string().max(4000).default(''),
});

export const completeFlightSchema = z.object({
  clientUuid: z.string().uuid().optional(),
  voltagePostLanding: z.coerce.number().min(0).max(120).nullable().optional(),
  timeOnAirSec: z.coerce.number().int().min(0).max(86400).nullable().optional(),
  totalDistanceM: z.coerce.number().min(0).max(5000000).nullable().optional(),
  maxRangeM: z.coerce.number().min(0).max(2000000).nullable().optional(),
  powerConsumedMah: z.coerce.number().int().min(0).max(500000).nullable().optional(),
  maxAltitudeM: z.coerce.number().min(-500).max(50000).nullable().optional(),
  avgSpeedMs: z.coerce.number().min(0).max(300).nullable().optional(),
  maxSpeedMs: z.coerce.number().min(0).max(300).nullable().optional(),
  rssiMin: z.coerce.number().min(-150).max(255).nullable().optional(),
  lqMin: z.coerce.number().min(0).max(100).nullable().optional(),
  droppingResult: z.enum(DROPPING_RESULTS).default('NONE'),
  droppingNotes: z.string().max(1000).nullable().optional(),
  dataSource: z.enum(FLIGHT_DATA_SOURCES).default('MANUAL'),
  manualOverrideFields: z.array(z.string()).default([]),
  rawLogStorageKey: z.string().nullable().optional(),
  rawLogFilename: z.string().nullable().optional(),
  rawLogSizeBytes: z.coerce.number().int().min(0).nullable().optional(),
  parserWarnings: z.array(z.string()).default([]),
  flightNotes: z.string().max(4000).default(''),
});

export const updateFlightSchema = completeFlightSchema.partial().extend({
  missionTitle: z.string().trim().min(1).max(160).optional(),
  voltagePreTakeoff: z.coerce.number().min(0).max(120).optional(),
  flightDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal terbang tidak valid.').optional(),
  airframeId: z.string().uuid().optional(),
  batteryId: z.string().uuid().optional(),
  motorId: z.string().uuid().nullable().optional(),
  propellerId: z.string().uuid().nullable().optional(),
});

// Research Notes
export const createNoteSchema = z.object({
  clientUuid: z.string().uuid().optional(),
  title: z.string().trim().min(1, 'Judul catatan wajib diisi.').max(200),
  contentJson: z.array(z.record(z.unknown())).default([]),
  divisionId: z.string().uuid(),
  subteamId: z.string().uuid().nullable().optional(),
  tagIds: z.array(z.string().uuid()).default([]),
});

export const updateNoteSchema = z.object({
  version: z.coerce.number().int().positive(),
  title: z.string().trim().min(1).max(200).optional(),
  contentJson: z.array(z.record(z.unknown())).optional(),
  divisionId: z.string().uuid().optional(),
  subteamId: z.string().uuid().nullable().optional(),
  tagIds: z.array(z.string().uuid()).optional(),
});

export const updateNoteStatusSchema = z.object({
  status: z.enum(NOTE_STATUSES),
  leaderReviewNote: z.string().max(2000).nullable().optional(),
});

// Chunked Uploads
export const initUploadSchema = z.object({
  purpose: z.enum(UPLOAD_PURPOSES),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(120).default('application/octet-stream'),
  totalSizeBytes: z.coerce.number().int().positive().max(2 * 1024 * 1024 * 1024),
  chunkSizeBytes: z.coerce.number().int().min(1024 * 1024).max(20 * 1024 * 1024).default(15 * 1024 * 1024),
});
