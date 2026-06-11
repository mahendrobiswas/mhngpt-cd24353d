import { motion, AnimatePresence } from "framer-motion";
import { Mic, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { sendMessage } from "@/lib/ai.functions";
import { getActiveMode } from "@/lib/modes-store";

interface LiveVoiceProps {
  open: boolean;
  onClose: () => void;
}

type Phase = "idle" | "listening" | "thinking" | "speaking";

export function LiveVoice({ open, onClose }: LiveVoiceProps) {
  const callAi = useServerFn(sendMessage);
  const [phase, setPhase] = useState<Phase>("idle");
  const [hint, setHint] = useState("শুনছি…");
  const recogRef = useRef<any>(null);
  const stoppedRef = useRef(false);
  const historyRef = useRef<{ role: "user" | "assistant"; content: string }[]>([]);

  // Pick a Bangla voice if available
  const pickBnVoice = (): SpeechSynthesisVoice | null => {
    if (typeof window === "undefined" || !window.speechSynthesis) return null;
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((v) => /bn[-_]?(BD|IN)/i.test(v.lang)) ||
      voices.find((v) => /^bn/i.test(v.lang)) ||
      voices.find((v) => /hindi|hi-IN/i.test(v.lang)) ||
      null
    );
  };

  const speak = (text: string) =>
    new Promise<void>((resolve) => {
      if (typeof window === "undefined" || !window.speechSynthesis) return resolve();
      const u = new SpeechSynthesisUtterance(text);
      const v = pickBnVoice();
      if (v) u.voice = v;
      u.lang = v?.lang ?? "bn-BD";
      u.rate = 1;
      u.pitch = 1;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    });

  const startListening = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setHint("এই ব্রাউজারে ভয়েস সাপোর্ট নেই");
      return;
    }
    const r = new SR();
    r.continuous = false;
    r.interimResults = false;
    r.lang = "bn-BD";
    r.onstart = () => { setPhase("listening"); setHint("শুনছি…"); };
    r.onresult = async (e: any) => {
      const text = e.results[0]?.[0]?.transcript?.trim();
      if (!text) { restartIfOpen(); return; }
      setPhase("thinking");
      setHint("ভাবছি…");
      try {
        const currentMode = getActiveMode();
        const res = await callAi({
          data: {
            prompt: text,
            modeId: currentMode?.id,
            history: historyRef.current.slice(-10),
          },
        });
        const answer = res.response || res.error || "এখন উত্তর দেওয়া যাচ্ছে না।";
        historyRef.current.push({ role: "user", content: text });
        historyRef.current.push({ role: "assistant", content: answer });
        setPhase("speaking");
        setHint("বলছি…");
        await speak(answer);
      } catch {
        await speak("এখন ভয়েস উত্তর দেওয়া যাচ্ছে না।");
      }
      restartIfOpen();
    };
    r.onerror = () => { restartIfOpen(); };
    r.onend = () => {
      if (phase === "listening") restartIfOpen();
    };
    recogRef.current = r;
    try { r.start(); } catch { /* already started */ }
  };

  const restartIfOpen = () => {
    if (stoppedRef.current) return;
    setTimeout(() => { if (!stoppedRef.current) startListening(); }, 250);
  };

  useEffect(() => {
    if (!open) return;
    stoppedRef.current = false;
    historyRef.current = [];
    // Prime voices list
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }
    startListening();
    return () => {
      stoppedRef.current = true;
      try { recogRef.current?.stop(); } catch { /* noop */ }
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] bg-background/95 backdrop-blur-md flex flex-col"
        >
          <div className="flex items-center justify-between px-5 py-4">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-base">🎤</span>
              <span className="font-medium text-emerald-400">
                {phase === "listening" ? "শুনছি . . ." : phase === "thinking" ? "ভাবছি . . ." : phase === "speaking" ? "বলছি . . ." : hint}
              </span>
            </div>
            <button
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-foreground"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center gap-10">
            <div className="relative">
              <motion.div
                animate={{
                  scale: phase === "speaking" ? [1, 1.15, 1] : phase === "listening" ? [1, 1.08, 1] : 1,
                  opacity: phase === "thinking" ? [0.6, 1, 0.6] : 1,
                }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
                className="h-44 w-44 rounded-full bg-gradient-to-br from-orange-400 to-rose-500 shadow-[0_0_80px_oklch(0.75_0.18_40/0.5)] flex items-center justify-center"
              >
                <Mic className="h-16 w-16 text-white" />
              </motion.div>
              <div className="absolute inset-[-30px] rounded-full border border-orange-400/20 animate-pulse" />
            </div>

            <div className="flex items-end gap-1.5 h-10">
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <motion.span
                  key={i}
                  animate={{ height: phase === "idle" ? 6 : [8, 28, 8] }}
                  transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.08, ease: "easeInOut" }}
                  className="w-1.5 rounded-full bg-orange-400"
                />
              ))}
            </div>

            <p className="px-8 text-center text-xs text-muted-foreground max-w-xs">
              বাংলায় কথা বলুন। আমি শুনছি এবং কণ্ঠে উত্তর দেব। বন্ধ করতে উপরে ❌ চাপুন।
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
