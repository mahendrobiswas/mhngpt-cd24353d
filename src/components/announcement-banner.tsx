import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, Megaphone, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Color = "info" | "warning" | "success" | "amber";

const STYLES: Record<Color, { bg: string; border: string; text: string; Icon: typeof Megaphone }> = {
  info: { bg: "bg-sky-400/10", border: "border-sky-400/30", text: "text-sky-200", Icon: Info },
  warning: { bg: "bg-amber-400/10", border: "border-amber-400/30", text: "text-amber-200", Icon: AlertTriangle },
  success: { bg: "bg-emerald-400/10", border: "border-emerald-400/30", text: "text-emerald-200", Icon: CheckCircle2 },
  amber: { bg: "bg-amber-400/10", border: "border-amber-400/20", text: "text-amber-200", Icon: Megaphone },
};

export function AnnouncementBanner() {
  const [msg, setMsg] = useState("");
  const [color, setColor] = useState<Color>("amber");
  const [enabled, setEnabled] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    supabase.from("settings").select("key,value").in("key", ["announcement", "announcement_color", "announcement_enabled"])
      .then(({ data }) => {
        const map = new Map((data ?? []).map((r) => [r.key, r.value as string]));
        setMsg(map.get("announcement") ?? "");
        const c = (map.get("announcement_color") ?? "amber") as Color;
        setColor(["info", "warning", "success", "amber"].includes(c) ? c : "amber");
        setEnabled((map.get("announcement_enabled") ?? "true") !== "false");
      });
  }, []);

  if (!msg || dismissed || !enabled) return null;
  const s = STYLES[color];
  return (
    <div className={`flex items-center gap-2 border-b ${s.border} ${s.bg} px-4 py-2 text-xs ${s.text}`}>
      <s.Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="flex-1 truncate">{msg}</span>
      <button onClick={() => setDismissed(true)} className="rounded p-1 hover:bg-white/5">
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}
