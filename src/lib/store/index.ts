import { localStore } from "@/lib/store/local";
import { supabaseStore } from "@/lib/store/supabase";
import { useSupabase } from "@/lib/env";

export function getStore() {
  if (useSupabase() && process.env.FORCE_LOCAL_AUTH !== "true") {
    return supabaseStore;
  }
  return localStore;
}

export function storageMode(): "local" | "supabase" {
  return useSupabase() && process.env.FORCE_LOCAL_AUTH !== "true" ? "supabase" : "local";
}
