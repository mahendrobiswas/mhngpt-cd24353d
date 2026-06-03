import { useEffect, useState } from "react";
import { Megaphone, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export function AnnouncementBanner() {
  const [msg, setMsg] = useState("");
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    supabase.from("settings").select("value").eq("key", "announcement").maybeSingle()
      .then(({ data }) => setMsg((data?.value as string) ?? ""));
  }, []);

  if (!msg || dismissed) return null;
  return (
    <div className="flex items-center gap-2 border-b border-amber-400/20 bg-amber-400/10 px-4 py-2 text-xs text-amber-200">
      <Megaphone className="h-3.5 w-3.5 shrink-0" />
      <span className="flex-1 truncate">{msg}</span>
      <button onClick={() => setDismissed(true)} className="rounded p-1 hover:bg-amber-400/10">
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}
