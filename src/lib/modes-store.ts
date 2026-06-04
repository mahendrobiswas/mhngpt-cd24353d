import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface Mode {
  id: string;
  name: string;
  emoji: string;
  system_prompt?: string;
  is_pro: boolean;
  order: number;
  active: boolean;
  description?: string | null;
  placeholder?: string | null;
}

const ACTIVE_MODE_KEY = "mhn-gpt::active-mode";

// Singleton state attached to globalThis so every chunk/import shares it
type Store = {
  modes: Mode[];
  activeId: string | null;
  listeners: Set<() => void>;
  loaded: boolean;
  loading: boolean;
};

const g = globalThis as unknown as { __mhnModeStore?: Store };
const store: Store = (g.__mhnModeStore ??= {
  modes: [],
  activeId:
    typeof window !== "undefined" ? localStorage.getItem(ACTIVE_MODE_KEY) : null,
  listeners: new Set<() => void>(),
  loaded: false,
  loading: false,
});

const emit = () => {
  store.listeners.forEach((l) => l());
};

const loadModes = async () => {
  if (store.loading) return;
  store.loading = true;
  const { data } = await supabase
    .from("modes")
    .select('id,name,emoji,is_pro,"order",active,description,placeholder')
    .eq("active", true)
    .order("order", { ascending: true });
  store.modes = (data as Mode[]) ?? [];
  store.loaded = true;
  store.loading = false;
  emit();
};

const subscribe = (cb: () => void) => {
  store.listeners.add(cb);
  if (!store.loaded && !store.loading) loadModes();
  return () => {
    store.listeners.delete(cb);
  };
};

const getSnapshot = () => {
  // Return a stable composite key so React notices changes
  return `${store.modes.length}:${store.activeId ?? ""}`;
};

const getServerSnapshot = () => "0:";

export function setActiveMode(id: string) {
  store.activeId = id;
  if (typeof window !== "undefined") localStorage.setItem(ACTIVE_MODE_KEY, id);
  emit();
}

export function getActiveMode(): Mode | null {
  return (
    store.modes.find((m) => m.id === store.activeId) ?? store.modes[0] ?? null
  );
}

export function getAllModes(): Mode[] {
  return store.modes;
}

export function useModes() {
  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return {
    modes: store.modes,
    active: getActiveMode(),
    setActive: setActiveMode,
    reload: loadModes,
  };
}
