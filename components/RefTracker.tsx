'use client';
import { useEffect } from 'react';
import { captureAttribution } from '@/lib/ref-tracking';

/**
 * Invisible component mounted in the root layout. Captures any ?ref= or
 * ?utm_* query params on first page load and persists them for 30 days,
 * so when the user eventually signs up we can attribute the source.
 */
export function RefTracker() {
  useEffect(() => { captureAttribution(); }, []);
  return null;
}
