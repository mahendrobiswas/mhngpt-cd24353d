import { motion } from "framer-motion";
import { ArrowUp, AudioLines, Mic, Paperclip, Square, X, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LiveVoice } from "./live-voice";
import { compressImage } from "@/lib/image-utils";

interface PromptDockProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (imageDataUrls?: string[]) => void;
  onStop?: () => void;
  isStreaming?: boolean;
  disabled?: boolean;
  placeholder?: string;
  inline?: boolean;
}

const MAX_IMAGES = 4;
const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB raw upload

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
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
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
    if (disabled || (!value.trim() && images.length === 0)) return;
    const imgs = images.length ? images : undefined;
    setImages([]);
    onSubmit(imgs);
    requestAnimationFrame(() => ref.current?.focus());
  };

  const handleFiles = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    const slots = MAX_IMAGES - images.length;
    if (slots <= 0) {
      alert(`সর্বোচ্চ ${MAX_IMAGES}টি ছবি পাঠানো যাবে`);
      return;
    }
    const picked = list.slice(0, slots);
    const tooBig = picked.find((f) => f.size > MAX_FILE_BYTES);
    if (tooBig) {
      alert("প্রতিটি ছবি সর্বোচ্চ 20MB হতে পারবে");
      return;
    }
    setUploading(true);
    try {
      const compressed = await Promise.all(picked.map((f) => compressImage(f)));
      setImages((prev) => [...prev, ...compressed].slice(0, MAX_IMAGES));
    } catch {
      alert("ছবি প্রসেস করতে সমস্যা হয়েছে");
    } finally {
      setUploading(false);
    }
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

  const canSend = (!!value.trim() || images.length > 0) && !disabled && !uploading;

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

          {(images.length > 0 || uploading) && (
            <div className="flex flex-wrap gap-2 m-2">
              {images.map((url, i) => (
                <div key={i} className="relative inline-block">
                  <img src={url} alt="" className="h-20 w-20 rounded-xl object-cover border border-border/60" />
                  <button
                    onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}
                    aria-label="Remove image"
                    className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {uploading && (
                <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-border/60 bg-white/5">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              )}
            </div>
          )}
          <div className="flex items-end gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) handleFiles(e.target.files);
                e.target.value = "";
              }}
            />

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-muted-foreground transition hover:bg-white/5 hover:text-foreground"
              title="Attach image"
              aria-label="Attach image"
            >
              <Paperclip className="h-4.5 w-4.5" />
            </button>
            <textarea
              ref={ref}
              value={value}
              onChange={(e) => onChange(e.target.value)}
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
                aria-label={listening ? "Stop voice input" : "Voice input"}
              >
                <Mic className="h-4.5 w-4.5" />
              </button>
            )}
            {isStreaming ? (
              <motion.button
                whileTap={{ scale: 0.94 }}
                onClick={onStop}
                className="flex h-10 w-10 items-center justify-center rounded-2xl bg-destructive text-destructive-foreground transition"
                title="Stop" aria-label="Stop generating"
              >
                <Square className="h-4 w-4 fill-current" />
              </motion.button>
            ) : canSend ? (
              <motion.button
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                onClick={submit}
                className="flex h-10 w-10 items-center justify-center rounded-2xl bg-neon-gradient text-primary-foreground transition"
                title="Send" aria-label="Send message"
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
