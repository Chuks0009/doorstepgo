/* Track a record by reference. Records the signed-in user can see come from
   the live (realtime) collections; anything else — a guest, or a link shared
   with family — is looked up publicly and refreshed every 15 seconds. */
import { useEffect, useState } from 'react';
import { useInterval } from './index';

export type TrackState<T> = { status: 'idle' | 'loading' | 'missing' | 'error' } | { status: 'found'; record: T };

export function useTracked<T extends { reference: string; id: string }>(ref: string, live: T[], lookup: (ref: string) => Promise<T | undefined>): TrackState<T> {
  const key = ref.trim().toLowerCase();
  const cached = key ? live.find((x) => x.reference.toLowerCase() === key || x.id === ref) : undefined;
  const [remote, setRemote] = useState<TrackState<T>>({ status: 'idle' });

  const fetchIt = (quiet: boolean) => {
    if (!key || cached) return;
    if (!quiet) setRemote({ status: 'loading' });
    lookup(ref)
      .then((r) => setRemote(r ? { status: 'found', record: r } : { status: 'missing' }))
      .catch(() => !quiet && setRemote({ status: 'error' }));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => fetchIt(false), [key, !!cached]);
  useInterval(() => fetchIt(true), key && !cached && remote.status === 'found' ? 15_000 : null);

  if (!key) return { status: 'idle' };
  if (cached) return { status: 'found', record: cached };
  return remote;
}
