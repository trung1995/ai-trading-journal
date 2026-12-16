import { pgTable, uuid, text, timestamp, numeric, integer, jsonb, index, unique, check, uniqueIndex, vector, bigint } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { authUsers } from 'drizzle-orm/supabase';
import { SECTION_KEYS, DIARY_TYPES, LOCALES, COACH_LANGUAGES, DEFAULT_SETTINGS } from '@journal/shared';
import type { DiaryEntryData, TradeReview } from '@journal/shared';
import type { TradeToolInput, PreSessionToolInput, PostSessionToolInput, UpdatePlanInput, PlanSectionInput } from '@journal/shared';

type ToolInput = TradeToolInput | PreSessionToolInput | PostSessionToolInput | UpdatePlanInput;
export type CoachMessageData =
  | { kind: 'user'; source: 'voice' | 'text' }
  | { kind: 'assistant'; toolCalls: { toolCallId: string; toolName: string }[]; finishReason: string }
  | { kind: 'tool'; toolCallId: string; toolName: string; input: ToolInput; status: 'saved' | 'rejected'; saved?: ToolInput };

const userId = () => uuid('user_id').notNull().references(() => authUsers.id, { onDelete: 'cascade' });
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const planSections = pgTable('plan_sections', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userId(),
  sectionKey: text('section_key', { enum: SECTION_KEYS }).notNull(),
  content: jsonb('content').$type<PlanSectionInput>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique('plan_sections_user_section').on(t.userId, t.sectionKey),
]).enableRLS();

export const diaryEntries = pgTable('diary_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userId(),
  type: text('type', { enum: DIARY_TYPES }).notNull(),
  occurredAt: timestamp('occurred_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  instrument: text('instrument'),
  resultPoints: numeric('result_points'),
  data: jsonb('data').$type<DiaryEntryData>().notNull(),
  rawTranscript: text('raw_transcript'),
  createdAt: createdAt(),
  idempotencyKey: text('idempotency_key'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('diary_entries_user_time').on(
    t.userId, 
    t.occurredAt.desc().nullsFirst(),
    t.id.desc().nullsFirst(),
  ),
  uniqueIndex('diary_entries_user_idem').on(t.userId, t.idempotencyKey),
  check('diary_entries_trade_has_instrument', sql`${t.type} <> 'trade' OR ${t.instrument} is not null`)
]).enableRLS();

// Built from the shared constants, so the CHECK and the TypeScript type list the same values.
const sqlList = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(', '));

// One row per user, created on the first change; a user without a row gets DEFAULT_SETTINGS.
export const userSettings = pgTable('user_settings', {
  userId: uuid('user_id').primaryKey().references(() => authUsers.id, { onDelete: 'cascade' }),
  locale: text('locale', { enum: LOCALES }).notNull().default(DEFAULT_SETTINGS.locale),
  coachLanguage: text('coach_language', { enum: COACH_LANGUAGES }).notNull().default(DEFAULT_SETTINGS.coachLanguage),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check('user_settings_locale', sql`${t.locale} in (${sqlList(LOCALES)})`),
  check('user_settings_coach_language', sql`${t.coachLanguage} in (${sqlList(COACH_LANGUAGES)})`),
]).enableRLS();

export const REVIEW_STATUSES = ['pending', 'ready', 'failed'] as const;

export type LegacyTradeReview = {
  verdict: 'by_plan' | 'violation' | 'unclear';
  summary: string;
  improvements: string[];
}
export type StoredTradeReview = TradeReview | LegacyTradeReview;

export const tradeReviews = pgTable('trade_reviews', {
  id: uuid('id').primaryKey().defaultRandom(),
  entryId: uuid('entry_id').notNull().references(() => diaryEntries.id, { onDelete: 'cascade' }),
  userId: userId(),
  status: text('status', { enum: REVIEW_STATUSES }).notNull(),
  content: jsonb('content').$type<StoredTradeReview>(),
  error: text('error'),
  model: text('model'),
  costUsd: numeric('cost_usd'),
  createdAt: createdAt(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('trade_reviews_entry').on(t.entryId),
  check('trade_reviews_ready_has_content', sql`${t.status} <> 'ready' OR ${t.content} is not null`),
]).enableRLS();

export const coachMessages = pgTable('coach_messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userId(),
  conversationId: uuid('conversation_id').notNull(),
  role: text('role', { enum: ['user', 'assistant', 'tool'] }).notNull(),
  data: jsonb('data').$type<CoachMessageData>(),
  content: text('content').notNull(),
  model: text('model'),
  inputTokens: integer('input_tokens'),
  outputTokens: integer('output_tokens'),
  cachedReadTokens: integer('cached_read_tokens'),
  cachedWriteTokens: integer('cached_write_tokens'),
  costUsd: numeric('cost_usd'),
  latencyMs: integer('latency_ms'),
  createdAt: createdAt(),
}, (t) => [
  index('coach_messages_conversation').on(t.userId, t.conversationId, t.createdAt.desc()),
]).enableRLS();

export const KB_STATUSES = ['pending', 'indexing', 'ready', 'failed'] as const;
export const EMBEDDING_DIMENSIONS = 1536;

export const kbDocuments = pgTable('kb_documents', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull(),                 // file name, e.g. 'risk-management' — stable key for upserts
  title: text('title').notNull(),               // the '# ...' heading
  content: text('content').notNull(),           // full markdown source
  contentHash: text('content_hash').notNull(),  // sha256 of the current content
  indexedHash: text('indexed_hash'),            // sha256 of the content the chunks were built from
  status: text('status', { enum: KB_STATUSES }).notNull().default('pending'),
  chunkCount: integer('chunk_count').notNull().default(0),
  error: text('error'),
  createdAt: createdAt(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('kb_documents_slug').on(t.slug),
  // A document can be 'ready' only if its chunks were built from the current content.
  check('kb_documents_ready_is_indexed',  sql`${t.status} <> 'ready' OR ${t.indexedHash} IS NOT DISTINCT FROM ${t.contentHash}`),
]).enableRLS();

export const kbChunks = pgTable('kb_chunks', {
  id: uuid('id').primaryKey().defaultRandom(),
  documentId: uuid('document_id').notNull().references(() => kbDocuments.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),       // order of the chunk within the document
  heading: text('heading').notNull(),            // the '## ...' heading of the section
  content: text('content').notNull(),            // section body without the heading (used for citations)
  embedding: vector('embedding', { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
  embeddingModel: text('embedding_model').notNull(), // re-embed all chunks when the model changes
}, (t) => [
  uniqueIndex('kb_chunks_document_position').on(t.documentId, t.position),
  // Operator class must match the query operator: vector_cosine_ops <-> `<=>`.
  index('kb_chunks_embedding_hnsw').using('hnsw', t.embedding.op('vector_cosine_ops')),
]).enableRLS();

export const inviteCodes = pgTable('invite_codes', {
  code: text('code').primaryKey(),
  budgetMicroUsd: bigint('budget_micro_usd', { mode: 'number' }).notNull(),
  maxUses: integer('max_uses').notNull().default(1),
  usedCount: integer('used_count').notNull().default(0),
  note: text('note'),
  createdAt: createdAt(),
}, (t) => [
  check('invite_codes_used_count_range', sql`${t.usedCount} <= ${t.maxUses} AND ${t.usedCount} >= 0`),
]).enableRLS();

export const userBudgets = pgTable('user_budgets', {
  userId: userId().primaryKey(),
  limitMicroUsd: bigint('limit_micro_usd', { mode: 'number' }),
  inviteCode: text('invite_code').references(() => inviteCodes.code, { onDelete: 'set null' }),
  createdAt: createdAt(),
}, (t) => [
  check('user_budgets_limit_nonnegative', sql`${t.limitMicroUsd} >= 0 OR ${t.limitMicroUsd} IS NULL`),
]).enableRLS();

export const USAGE_FEATURES = ['chat', 'voice', 'review', 'plan_eval'] as const;

export const usageEvents = pgTable('usage_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userId(),
  feature: text('feature', { enum: USAGE_FEATURES }).notNull(),
  model: text('model').notNull(),
  inputTokens: integer('input_tokens').notNull(),
  outputTokens: integer('output_tokens').notNull(),
  costMicroUsd: bigint('cost_micro_usd', { mode: 'number' }).notNull(),
  createdAt: createdAt(),
}, (t) => [
  index('usage_events_user_time').on(t.userId, t.createdAt.desc()),
  check('usage_events_cost_nonnegative', sql`${t.costMicroUsd} >= 0`),
]).enableRLS();

export type PlanSection = typeof planSections.$inferSelect;
export type DiaryEntry = typeof diaryEntries.$inferSelect;
export type NewDiaryEntry = typeof diaryEntries.$inferInsert;
export type CoachMessage = typeof coachMessages.$inferSelect;
