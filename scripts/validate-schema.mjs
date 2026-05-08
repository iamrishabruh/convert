import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const schema = readFileSync(join(process.cwd(), 'supabase/schema.sql'), 'utf8');

const expectations = [
  'create table if not exists public.usage_ledger',
  'create table if not exists public.usage_monthly',
  'create or replace function public.reserve_usage',
  'create or replace function public.refund_usage',
  'create or replace function public.adjust_usage',
  'create table if not exists public.stripe_events',
  "check (status in ('queued', 'processing', 'completed', 'failed', 'cancelled'))",
  'create unique index if not exists usage_ledger_one_reservation_per_job',
  'create unique index if not exists usage_ledger_one_refund_per_job'
];

const missing = expectations.filter((needle) => !schema.includes(needle));
if (missing.length) {
  console.error(`Schema validation failed. Missing:\n${missing.map((item) => `- ${item}`).join('\n')}`);
  process.exit(1);
}

console.log('Supabase schema expectations are present.');
