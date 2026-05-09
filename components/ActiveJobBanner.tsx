'use client';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { loadActiveJob, saveActiveJob, clearActiveJob, StoredJob, TERMINAL_STATUSES } from '@/lib/active-job';

export function ActiveJobBanner() {
  const [job, setJob] = useState<StoredJob | null>(null);
  const [dismissed, setDismissed] = useState(false);

  // Load persisted job on mount (client-only — localStorage unavailable on server)
  useEffect(() => {
    const stored = loadActiveJob();
    if (stored) setJob(stored);
  }, []);

  // Poll while job is in a non-terminal state
  useEffect(() => {
    if (!job || TERMINAL_STATUSES.has(job.status) || dismissed) return;

    const poll = async () => {
      const supabase = createBrowserSupabase();
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      try {
        const res  = await fetch(`/api/jobs/${job.id}`, { headers: { authorization: `Bearer ${data.session.access_token}` } });
        const json = await res.json();
        if (res.ok && json.job) {
          const updated: StoredJob = { ...json.job, savedAt: Date.now() };
          setJob(updated);
          saveActiveJob(updated);
        }
      } catch { /* network blip — retry on next tick */ }
    };

    const timer = setInterval(poll, 3000);
    return () => clearInterval(timer);
  }, [job, dismissed]);

  const dismiss = useCallback(() => {
    setDismissed(true);
    clearActiveJob();
  }, []);

  // Nothing to show: no job, dismissed, or job was cleared
  if (!job || dismissed) return null;

  const isActive    = !TERMINAL_STATUSES.has(job.status);
  const isCompleted = job.status === 'completed';
  const isFailed    = job.status === 'failed';

  const bannerClass = isCompleted
    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
    : isFailed
    ? 'border-red-500/40 bg-red-500/10 text-red-300'
    : 'border-blue-500/30 bg-blue-500/8 text-blue-200';

  return (
    <div className={`border-b ${bannerClass} px-5 py-2`}>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 text-sm">
        <div className="flex items-center gap-3 min-w-0">
          {isActive && (
            <span className="inline-block h-2 w-2 shrink-0 animate-pulse rounded-full bg-blue-400" />
          )}
          {isCompleted && <span className="shrink-0">✓</span>}
          {isFailed    && <span className="shrink-0">✕</span>}

          <span className="truncate">
            {isActive    && 'Your image pack is being processed…'}
            {isCompleted && 'Your ZIP is ready to download.'}
            {isFailed    && `Job failed${job.error_message ? `: ${job.error_message.slice(0, 80)}` : '.'}`}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {isCompleted && job.zip_signed_url && (
            <a href={job.zip_signed_url} download className="text-xs font-bold uppercase tracking-widest underline hover:no-underline">
              Download →
            </a>
          )}
          {isCompleted && !job.zip_signed_url && (
            <Link href="/app/jobs" className="text-xs font-bold uppercase tracking-widest underline hover:no-underline">
              View in history →
            </Link>
          )}
          {!isCompleted && (
            <Link href="/app/upload" className="text-xs font-bold uppercase tracking-widest underline hover:no-underline">
              View status →
            </Link>
          )}
          <button
            onClick={dismiss}
            aria-label="Dismiss"
            className="text-base leading-none opacity-60 hover:opacity-100 transition-opacity"
          >
            ×
          </button>
        </div>
      </div>
    </div>
  );
}
