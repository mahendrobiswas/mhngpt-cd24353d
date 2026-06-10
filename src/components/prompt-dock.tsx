import { motion } from "framer-motion";
import { ArrowUp, AudioLines, Mic, Paperclip, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LiveVoice } from "./live-voice";

interface PromptDockProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (imageDataUrl?: string) => void;
  onStop?: () => void;
  isStreaming?: boolean;
  disabled?: boolean;
  placeholder?: string;
  inline?: boolean;
}

export function PromptDock({
  value,
  onChange,
  onSubmit,
  onStop,
  isStreaming,
  disabled,
  placeholder,
  inline,
}: PromptDockProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recogRef = useRef<any>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [liveOpen, setLiveOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setSpeechSupported(!!SR);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  useEffect(() => { ref.current?.focus(); }, []);

  const submit = () => {
    if (disabled || (!value.trim() && !imageDataUrl)) return;
    const img = imageDataUrl ?? undefined;
    setImageDataUrl(null);
    onSubmit(img);
    requestAnimationFrame(() => ref.current?.focus());
  };

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    if (file.size > 5 * 1024 * 1024) {
      alert("Image must be under 5MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImageDataUrl(reader.result as string);
    reader.readAsDataURL(file);
  };

  const toggleMic = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    if (listening) {
      recogRef.current?.stop();
      return;
    }
    const r = new SR();
    r.continuous = false;
    r.interimResults = true;
    r.lang = /[\u0980-\u09FF]/.test(value) ? "bn-BD" : "en-US";
    let finalText = value;
    r.onresult = (e: any) => {
      let interim = "";
      let final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t;
        else interim += t;
      }
      if (final) finalText = (finalText + " " + final).trim();
      onChange((finalText + " " + interim).trim());
    };
    r.onend = () => { setListening(false); recogRef.current = null; };
    r.onerror = () => { setListening(false); recogRef.current = null; };
    recogRef.current = r;
    setListening(true);
    r.start();
  };

  const canSend = (!!value.trim() || !!imageDataUrl) && !disabled;

  const wrapperClass = inline
    ? "w-full px-4"
    : "pointer-events-none sticky bottom-0 z-20 px-4 pb-4 pt-2";
  const innerClass = inline
    ? "mx-auto w-full max-w-2xl"
    : "pointer-events-auto mx-auto w-full max-w-3xl";

  return (
    <div className={wrapperClass}>
      <div className={innerClass}>
        <div className="ring-glow relative rounded-3xl glass-strong p-2 shadow-[0_8px_30px_oklch(0_0_0/0.35)] transition">

          {imageDataUrl && (
            <div className="relative inline-block m-2">
              <img src={imageDataUrl} alt="" className="h-20 w-20 rounded-xl object-cover border border-border/60" />
              <button
                onClick={() => setImageDataUrl(null)}
                className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <div className="flex items-end gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-muted-foreground transition hover:bg-white/5 hover:text-foreground"
              title="Attach image"
            >
              <Paperclip className="h-4.5 w-4.5" />
            </button>
            <textarea
              ref={ref}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              rows={1}
              placeholder={listening ? "শুনছি… কথা বলুন" : (placeholder ?? "Message MHN GPT…")}
              className="max-h-[200px] flex-1 resize-none bg-transparent px-2 py-2.5 text-[0.95rem] text-foreground placeholder:text-muted-foreground/60 outline-none"
            />
            {speechSupported && (
              <button
                type="button"
                onClick={toggleMic}
                className={`flex h-10 w-10 items-center justify-center rounded-2xl transition ${
                  listening
                    ? "bg-destructive/20 text-destructive animate-pulse"
                    : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                }`}
                title={listening ? "Stop" : "Voice input"}
              >
                <Mic className="h-4.5 w-4.5" />
              </button>
            )}
            {isStreaming ? (
              <motion.button
                whileTap={{ scale: 0.94 }}
                onClick={onStop}
                className="flex h-10 w-10 items-center justify-center rounded-2xl bg-destructive text-destructive-foreground transition"
                title="Stop"
              >
                <Square className="h-4 w-4 fill-current" />
              </motion.button>
            ) : canSend ? (
              <motion.button
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                onClick={submit}
                className="flex h-10 w-10 items-center justify-center rounded-2xl bg-neon-gradient text-primary-foreground transition"
                title="Send"
              >
                <ArrowUp className="h-4.5 w-4.5" />
              </motion.button>
            ) : (
              <motion.button
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => setLiveOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-black transition shadow"
                title="Live voice chat"
              >
                <AudioLines className="h-4.5 w-4.5" />
              </motion.button>
            )}
          </div>
        </div>
        <p className="mt-2 text-center text-[11px] text-muted-foreground/60">
          MHN GPT can make mistakes. Verify important info.
        </p>
      </div>
      <LiveVoice open={liveOpen} onClose={() => setLiveOpen(false)} />
    </div>
  );
}
