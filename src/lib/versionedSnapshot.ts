export type SnapshotVersion = { id: string; fetched_at: string | null };
export type VersionedSnapshot<T> = SnapshotVersion & { payload: T };

/** Per-view, memory-only reuse. Every read still verifies access and the saved version. */
export function createVersionedSnapshotReader<T>(source: {
  scope: () => Promise<string | null>;
  metadata: (signal?: AbortSignal) => Promise<SnapshotVersion | null>;
  payload: (id: string, signal?: AbortSignal) => Promise<VersionedSnapshot<T> | null>;
}) {
  let saved: VersionedSnapshot<T> | null = null;
  let savedScope: string | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  return (signal?: AbortSignal): Promise<VersionedSnapshot<T> | null> => {
    const read = async () => {
      signal?.throwIfAborted();
      const scope = await source.scope();
      if (scope !== savedScope || !scope) saved = null;
      savedScope = scope;
      if (!scope) throw new Error("Sign in again to refresh the saved snapshot.");
      const version = await source.metadata(signal);
      signal?.throwIfAborted();
      let next: VersionedSnapshot<T> | null;
      if (!version) next = null;
      else if (saved && version.fetched_at && saved.id === version.id && saved.fetched_at === version.fetched_at) next = saved;
      else next = await source.payload(version.id, signal);
      signal?.throwIfAborted();
      if (scope !== await source.scope()) {
        saved = null;
        savedScope = null;
        throw new Error("Your session changed while refreshing the snapshot. Refresh again.");
      }
      saved = next;
      return next;
    };
    // Overlapping recovery checks cannot download the same version concurrently.
    const pending = queue.then(read);
    queue = pending.catch(() => undefined);
    return pending;
  };
}