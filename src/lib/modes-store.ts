import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface Mode {
  id: string;
  name: string;
  emoji: string;
  system_prompt: string;
  is_pro: boolean;
  order: number;
  active: boolean;
  description?: string | null;
  placeholder?: string | null;
}

const ACTIVE_MODE_KEY = "mhn-gpt::active-mode";

// Global shared state so all useModes() consumers stay in sync
let _modes: Mode[] = [];
let _activeId: string | null =
  typeof window !== "undefined" ? localStorage.getItem(ACTIVE_MODE_KEY) : null;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((l) => l());

const loadModes = async () => {
  const { data } = await supabase
    .from("modes")
    .select("*")
    .eq("active", true)
    .order("order", { ascending: true });
  _modes = (data as Mode[]) ?? [];
  notify();
};

export function useModes() {
  const [, force] = useState(0);

  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    if (_modes.length === 0) loadModes();
    return () => {
      listeners.delete(l);
    };
  }, []);

  const setActive = (id: string) => {
    _activeId = id;
    if (typeof window !== "undefined") localStorage.setItem(ACTIVE_MODE_KEY, id);
    notify();
  };

  const active =
    _modes.find((m) => m.id === _activeId) ?? _modes[0] ?? null;

  return { modes: _modes, active, setActive, reload: loadModes };
}
