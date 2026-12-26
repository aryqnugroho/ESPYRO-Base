import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// 1. Taxonomy & Identity
export const divisions = pgTable('divisions', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  isActive: boolean('is_active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const subteams = pgTable('subteams', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  isActive: boolean('is_active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const tags = pgTable('tags', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  category: text('category').notNull(), // SEASON | TOPIC
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    username: text('username').notNull().unique(),
    email: text('email').unique(),
    passwordHash: text('password_hash').notNull(),
    fullName: text('full_name').notNull(),
    nrp: text('nrp').notNull().unique(),
    studyProgram: text('study_program').notNull(),
    batchYear: integer('batch_year').notNull(),
    divisionId: uuid('division_id').references(() => divisions.id), // the led division, DIVISION_LEADER only
    role: text('role').notNull().default('MEMBER'), // LEADER | DIVISION_LEADER | MEMBER
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('users_one_leader_per_division').on(t.divisionId).where(sql`${t.role} = 'DIVISION_LEADER'`),
    check('users_division_only_for_division_leader', sql`(${t.role} = 'DIVISION_LEADER') = (${t.divisionId} IS NOT NULL)`),
  ],
);

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('refresh_tokens_user_idx').on(t.userId)],
);

export const inviteLinks = pgTable('invite_links', {
  id: uuid('id').defaultRandom().primaryKey(),
  token: text('token').notNull().unique(),
  createdBy: uuid('created_by')
    .notNull()
    .references(() => users.id),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  maxUses: integer('max_uses'),
  usedCount: integer('used_count').notNull().default(0),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// 2. Knowledge Base
export const noteTemplates = pgTable('note_templates', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description').notNull().default(''),
  contentJson: jsonb('content_json').notNull().default([]),
  isActive: boolean('is_active').notNull().default(true),
  createdBy: uuid('created_by').references(() => users.id),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const researchNotes = pgTable(
  'research_notes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clientUuid: uuid('client_uuid').unique(),
    title: text('title').notNull(),
    slug: text('slug').notNull(),
    contentJson: jsonb('content_json').notNull().default([]),
    divisionId: uuid('division_id')
      .notNull()
      .references(() => divisions.id),
    subteamId: uuid('subteam_id').references(() => subteams.id),
    status: text('status').notNull().default('DRAFT'), // DRAFT | IN_PROGRESS | VERIFIED | NEEDS_REVIEW
    version: integer('version').notNull().default(1),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id),
    lastEditedBy: uuid('last_edited_by')
      .notNull()
      .references(() => users.id),
    leaderReviewNote: text('leader_review_note'),
    reviewedBy: uuid('reviewed_by').references(() => users.id),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('research_notes_div_status_updated_idx').on(t.divisionId, t.status, t.updatedAt.desc())],
);

export const noteTags = pgTable(
  'note_tags',
  {
    noteId: uuid('note_id')
      .notNull()
      .references(() => researchNotes.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.noteId, t.tagId] })],
);

export const noteRevisions = pgTable(
  'note_revisions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    noteId: uuid('note_id')
      .notNull()
      .references(() => researchNotes.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    previousStatus: text('previous_status').notNull(),
    title: text('title').notNull(),
    contentJson: jsonb('content_json').notNull().default([]),
    editedBy: uuid('edited_by')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('note_revisions_note_version_idx').on(t.noteId, t.version.desc())],
);

export const noteAttachments = pgTable(
  'note_attachments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    noteId: uuid('note_id').references(() => researchNotes.id, { onDelete: 'cascade' }),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    fileSizeBytes: bigint('file_size_bytes', { mode: 'number' }).notNull(),
    storageKey: text('storage_key').notNull(),
    uploadedBy: uuid('uploaded_by')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('note_attachments_note_idx').on(t.noteId)],
);

export const referenceCategories = pgTable('reference_categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

export const references = pgTable('references', {
  id: uuid('id').defaultRandom().primaryKey(),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => referenceCategories.id),
  divisionId: uuid('division_id').references(() => divisions.id),
  subteamId: uuid('subteam_id').references(() => subteams.id),
  title: text('title').notNull(),
  externalUrl: text('external_url').notNull(),
  sourceName: text('source_name').notNull().default(''),
  internalNotes: text('internal_notes').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  createdBy: uuid('created_by')
    .notNull()
    .references(() => users.id),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const referenceReads = pgTable(
  'reference_reads',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    referenceId: uuid('reference_id')
      .notNull()
      .references(() => references.id, { onDelete: 'cascade' }),
    readAt: timestamp('read_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.referenceId] })],
);

// 3. Assets, Batteries & Flight Operations
export const motors = pgTable('motors', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  specsJson: jsonb('specs_json').notNull().default({}),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const propellers = pgTable('propellers', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  specsJson: jsonb('specs_json').notNull().default({}),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const airframes = pgTable('airframes', {
  id: uuid('id').defaultRandom().primaryKey(),
  regCode: text('reg_code').notNull().unique(),
  name: text('name').notNull(),
  divisionId: uuid('division_id')
    .notNull()
    .references(() => divisions.id),
  defaultMotorId: uuid('default_motor_id').references(() => motors.id),
  defaultPropellerId: uuid('default_propeller_id').references(() => propellers.id),
  status: text('status').notNull().default('OPERATIONAL'), // OPERATIONAL | MAINTENANCE | RETIRED
  specsJson: jsonb('specs_json').notNull().default({}),
  totalFlightSeconds: integer('total_flight_seconds').notNull().default(0),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const preflightChecklistTemplates = pgTable('preflight_checklist_templates', {
  id: uuid('id').defaultRandom().primaryKey(),
  divisionId: uuid('division_id').references(() => divisions.id), // null = global
  label: text('label').notNull(),
  section: text('section').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  isRequired: boolean('is_required').notNull().default(true), // a flight cannot start while one is unchecked
  isActive: boolean('is_active').notNull().default(true),
});

export const batteries = pgTable('batteries', {
  id: uuid('id').defaultRandom().primaryKey(),
  packCode: text('pack_code').notNull().unique(),
  chemistry: text('chemistry').notNull(), // LI_ION | LI_PO
  cellConfig: text('cell_config').notNull(),
  ratedCapacityMah: integer('rated_capacity_mah').notNull(),
  purchaseDate: text('purchase_date'),
  totalCycles: integer('total_cycles').notNull().default(0),
  chargeState: text('charge_state').notNull().default('STORAGE'), // CHARGED | STORAGE | NEEDS_CHARGE | IN_FLIGHT
  healthStatus: text('health_status').notNull().default('HEALTHY'), // HEALTHY | PRACTICE_ONLY | NEEDS_CHECK | RETIRED
  lastIrMohmJson: jsonb('last_ir_mohm_json'),
  lastStateChangedAt: timestamp('last_state_changed_at', { withTimezone: true }).notNull().defaultNow(),
  notes: text('notes').notNull().default(''),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const flightLogs = pgTable(
  'flight_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clientUuid: uuid('client_uuid').unique(),
    flightCode: text('flight_code').notNull().unique(),
    status: text('status').notNull().default('IN_FLIGHT'), // IN_FLIGHT | COMPLETED
    divisionId: uuid('division_id')
      .notNull()
      .references(() => divisions.id),
    airframeId: uuid('airframe_id')
      .notNull()
      .references(() => airframes.id),
    batteryId: uuid('battery_id')
      .notNull()
      .references(() => batteries.id),
    pilotOrLoggerId: uuid('pilot_or_logger_id')
      .notNull()
      .references(() => users.id),
    missionTitle: text('mission_title').notNull(),
    flightDate: text('flight_date').notNull(),
    componentSnapshotJson: jsonb('component_snapshot_json').notNull(),
    preflightChecklistJson: jsonb('preflight_checklist_json').notNull().default([]),
    voltagePreTakeoff: numeric('voltage_pre_takeoff', { precision: 6, scale: 2 }).notNull(),
    voltagePostLanding: numeric('voltage_post_landing', { precision: 6, scale: 2 }),
    timeOnAirSec: integer('time_on_air_sec'),
    totalDistanceM: numeric('total_distance_m', { precision: 12, scale: 2 }),
    maxRangeM: numeric('max_range_m', { precision: 12, scale: 2 }),
    powerConsumedMah: integer('power_consumed_mah'),
    maxAltitudeM: numeric('max_altitude_m', { precision: 10, scale: 2 }),
    avgSpeedMs: numeric('avg_speed_ms', { precision: 8, scale: 2 }),
    maxSpeedMs: numeric('max_speed_ms', { precision: 8, scale: 2 }),
    rssiMin: numeric('rssi_min', { precision: 8, scale: 2 }),
    lqMin: numeric('lq_min', { precision: 6, scale: 2 }),
    droppingResult: text('dropping_result').notNull().default('NONE'), // NONE | TEPAT | MELESET
    droppingNotes: text('dropping_notes'),
    dataSource: text('data_source').notNull().default('MANUAL'), // MANUAL | BIN_PARSED | TLOG_PARSED
    manualOverrideFields: jsonb('manual_override_fields').notNull().default([]),
    rawLogStorageKey: text('raw_log_storage_key'),
    rawLogFilename: text('raw_log_filename'),
    rawLogSizeBytes: bigint('raw_log_size_bytes', { mode: 'number' }),
    parserWarningsJson: jsonb('parser_warnings_json').notNull().default([]),
    flightNotes: text('flight_notes').notNull().default(''),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('flight_logs_div_created_idx').on(t.divisionId, t.createdAt.desc()),
    index('flight_logs_status_active_idx').on(t.status).where(sql`${t.archivedAt} IS NULL`),
  ],
);

export const batteryLogs = pgTable(
  'battery_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clientUuid: uuid('client_uuid').unique(),
    batteryId: uuid('battery_id')
      .notNull()
      .references(() => batteries.id),
    loggedBy: uuid('logged_by')
      .notNull()
      .references(() => users.id),
    actionType: text('action_type').notNull(), // CHARGE_FULL | STORAGE_CHARGE | DISCHARGE_BENCH | INSPECTION | FLIGHT_USAGE
    flightLogId: uuid('flight_log_id').references(() => flightLogs.id),
    cycleIncrement: integer('cycle_increment').notNull().default(0),
    voltageEnd: numeric('voltage_end', { precision: 6, scale: 2 }),
    cellVoltagesJson: jsonb('cell_voltages_json'),
    irMohmJson: jsonb('ir_mohm_json'),
    rechargedMah: integer('recharged_mah'),
    notes: text('notes').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('battery_logs_battery_created_idx').on(t.batteryId, t.createdAt.desc())],
);

export const uploadSessions = pgTable('upload_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  purpose: text('purpose').notNull(), // FLIGHT_LOG | NOTE_ATTACHMENT | NOTE_IMAGE
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  totalSizeBytes: bigint('total_size_bytes', { mode: 'number' }).notNull(),
  chunkSizeBytes: integer('chunk_size_bytes').notNull(),
  totalChunks: integer('total_chunks').notNull(),
  receivedChunksJson: jsonb('received_chunks_json').notNull().default([]),
  createdBy: uuid('created_by')
    .notNull()
    .references(() => users.id),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
