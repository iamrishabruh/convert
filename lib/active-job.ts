/**
 * Persists the user's most recent job to localStorage so that navigating
 * away and back restores job state and resumes polling automatically.
 */

export type StoredJob = {
  id: string;
  status: string;
  zip_signed_url?: string | null;
  error_message?: string;
  savedAt: number; // Date.now() when last written
};

const KEY = 'convert:active_job';

export function saveActiveJob(job: Omit<StoredJob, 'savedAt'>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...job, savedAt: Date.now() }));
  } catch {
    // localStorage may be unavailable in some contexts — fail silently
  }
}

export function loadActiveJob(): StoredJob | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const job = JSON.parse(raw) as StoredJob;
    // Drop entries older than 24 hours to avoid stale state
    if (Date.now() - (job.savedAt ?? 0) > 24 * 60 * 60 * 1000) {
      clearActiveJob();
      return null;
    }
    return job;
  } catch {
    return null;
  }
}

export function clearActiveJob() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

export const TERMINAL_STATUSES = new Set(['completed', 'failed', 'cancelled']);
