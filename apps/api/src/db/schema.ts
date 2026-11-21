import { pgTable, uuid, text, timestamp, numeric, integer, jsonb, index, unique, check, uniqueIndex } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { authUsers } from 'drizzle-orm/supabase';
import { SECTION_KEYS, DIARY_TYPES } from '@journal/shared';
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
  data: jsonb('data').notNull(),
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

export type PlanSection = typeof planSections.$inferSelect;
export type DiaryEntry = typeof diaryEntries.$inferSelect;
export type NewDiaryEntry = typeof diaryEntries.$inferInsert;
export type CoachMessage = typeof coachMessages.$inferSelect;
