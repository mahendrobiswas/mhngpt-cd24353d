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

export function useModes() {
  const [modes, setModes] = useState<Mode[]>([]);
  const [activeId, setActiveIdState] = useState<string | null>(null);

  const reload = async () => {
    const { data } = await supabase.from("modes").select("*").eq("active", true).order("order", { ascending: true });
    setModes((data as Mode[]) ?? []);
  };

  useEffect(() => {
    reload();
    if (typeof window !== "undefined") {
      setActiveIdState(localStorage.getItem(ACTIVE_MODE_KEY));
    }
  }, []);

  const setActive = (id: string) => {
    setActiveIdState(id);
    if (typeof window !== "undefined") localStorage.setItem(ACTIVE_MODE_KEY, id);
  };

  const active = modes.find((m) => m.id === activeId) ?? modes[0] ?? null;
  return { modes, active, setActive, reload };
}
