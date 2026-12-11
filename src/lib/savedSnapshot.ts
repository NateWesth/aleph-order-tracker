import { supabase } from "@/integrations/supabase/client";
import { createVersionedSnapshotReader, type SnapshotVersion, type VersionedSnapshot } from "./versionedSnapshot";

export const PO_SNAPSHOT_ID = "00000000-0000-0000-0000-000000000003";

/** Create inside a mounted view, never globally or in persistent device storage. */
export function createSavedSnapshotReader<T>(table: "buying_sheet_cache" | "po_tracking_cache", id?: string) {
  return createVersionedSnapshotReader<T>({
    scope: async () => {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      // Token rotation/sign-out invalidates reuse, including a new session for the same user.
      return data.session?.access_token || null;
    },
    metadata: async (signal) => {
      let query = supabase.from(table).select("id,fetched_at");
      if (id) query = query.eq("id", id);
      else query = query.order("fetched_at", { ascending: false }).limit(1);
      if (signal) query = query.abortSignal(signal);
      const { data, error } = await query.maybeSingle();
      if (error) throw error;
      return data as SnapshotVersion | null;
    },
    payload: async (rowId, signal) => {
      let query = supabase.from(table).select("id,payload,fetched_at").eq("id", rowId);
      if (signal) query = query.abortSignal(signal);
      const { data, error } = await query.maybeSingle();
      if (error) throw error;
      return data as VersionedSnapshot<T> | null;
    },
  });
}