import { AnimatePresence, motion } from "framer-motion";
import { Diamond } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { type ChatMessage, newId } from "@/lib/chat-storage";
import { useChatStore } from "@/lib/use-chat-store";
import { useAuth } from "@/lib/auth";
import { useModes, getActiveMode } from "@/lib/modes-store";
import { FREE_LIMIT, getFreeCount, incFreeCount } from "@/lib/free-limit";
import { sendMessage } from "@/lib/ai.functions";
import { streamImage } from "@/lib/stream-image";
import { editImage } from "@/lib/image-edit";
import { generateMusic } from "@/lib/generate-music";
import { generateSpeech } from "@/lib/generate-speech";
import { MessageBubble } from "./message-bubble";
import { PromptDock } from "./prompt-dock";
import { TypingIndicator } from "./typing-indicator";
import { LoginModal } from "./login-modal";
import { GetProModal } from "./get-pro-modal";
import { AnnouncementBanner } from "./announcement-banner";
import { ModeWelcome } from "./mode-welcome";
import { MhnLogo } from "./mhn-logo";

interface ChatWindowProps {
  threadId: string | null;
  onCreateThread: () => string;
}

export function ChatWindow({ threadId, onCreateThread }: ChatWindowProps) {
  const { userName, getThread, appendMessage, updateMessage } = useChatStore();
  const { profile, proSystemEnabled } = useAuth();
  const { active: activeMode } = useModes();
  const callAi = useServerFn(sendMessage);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showLogin, setShowLogin] = useState<string | null>(null);
  const [showPro, setShowPro] = useState(false);
  const [freeCount, setFreeCount] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setFreeCount(getFreeCount()); }, []);

  const thread = threadId ? getThread(threadId) : null;
  const messages = thread?.messages ?? [];

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, isLoading]);

  const send = async (text?: string, imageDataUrls?: string[]) => {
    const imgs = imageDataUrls ?? [];
    const firstImg = imgs[0];
    const prompt = (text ?? input).trim() || (imgs.length ? (imgs.length > 1 ? "এই ছবিগুলো বিশ্লেষণ করো" : "এই ছবিটা বিশ্লেষণ করো") : "");
    if (!prompt || isLoading) return;

    if (!profile && freeCount >= FREE_LIMIT) {
      setShowLogin("Free limit reached! Login to continue chatting for free.");
      return;
    }
    if (profile?.is_banned) {
      setShowLogin("Your account has been banned. Contact support.");
      return;
    }

    let activeId = threadId ?? onCreateThread();

    const userMsg: ChatMessage = {
      id: newId(), role: "user", content: prompt,
      imageUrl: firstImg,
      imageUrls: imgs.length > 1 ? imgs : undefined,
      createdAt: Date.now(),
    };
    appendMessage(activeId, userMsg);
    setInput("");
    setIsLoading(true);

    if (!profile) setFreeCount(incFreeCount());
    let pendingAssistantId: string | null = null;

    try {
      // Detect TTS (voice) intent
      const slashVoice = /^\/(voice|speak|tts|say)\s+/i.exec(prompt);
      const bnVoice = /(ভয়েস|ভইস|কণ্ঠ|কন্ঠ)\s*(বানা|তৈরি|দাও|বানিয়ে|generate|create|make)/i.test(prompt) ||
        /(এটা|এটি|এই কথা|এই টেক্সট|এই লেখা).*(পড়ে|পড়ো|বলো|বলে).*(শোনাও|দাও|শোনা)/i.test(prompt) ||
        /(text\s*to\s*speech|tts)\b/i.test(prompt) ||
        /(generate|create|make)\s+(a\s+)?(voice|speech|audio narration|narration)/i.test(prompt);
      const isVoiceReq = !!slashVoice || bnVoice;

      // Detect music-generation intent
      const slashMusic = /^\/(music|song|gaan|gan)\s+/i.exec(prompt);
      const bnMusic = /(গান|মিউজিক|সঙ্গীত|সুর)\s*(বানা|তৈরি|দাও|বানিয়ে|generate|create)/i.test(prompt) ||
        /(generate|create|make|compose)\s+(a\s+)?(song|music|track|tune|melody|beat)/i.test(prompt) ||
        /(song|music|gaan|gan).*(banao|banaw|banai|generate|create|make)/i.test(prompt);
      const isMusicReq = !isVoiceReq && (!!slashMusic || bnMusic);

      // Detect image-generation intent (more permissive — works without /image)
      const slashImg = /^\/(image|img|imagine|draw|pic|chobi)\s+/i.exec(prompt);
      const bnImg = /(ছবি|চবি|ইমেজ|ফটো|ফটু|পিকচার|পিক)/i.test(prompt) &&
        /(বানা|বানাও|বানিয়ে|বানায়ে|তৈরি|আঁক|আঁকো|আঁকুন|আঁকা|দাও|দে|দেখাও|generate|create|make|draw|paint|design)/i.test(prompt);
      const justBnImg = /^(একটা|একটি|একখানা|একটু)?\s*(সুন্দর|cute|cool)?\s*[\u0980-\u09FF\s,]+(ের|র)\s*(ছবি|চবি|ইমেজ|ফটো)\s*$/i.test(prompt);
      const enImg = /(generate|create|draw|make|paint|design|render|sketch|show me)\s+(an?\s+|some\s+|a\s+)?(image|img|picture|photo|art|drawing|painting|illustration|wallpaper|logo)/i.test(prompt) ||
        /(image|img|picture|photo|art|drawing|painting|illustration|wallpaper|logo)\s+(of|with|showing)\s+/i.test(prompt) ||
        /^(draw|paint|sketch|imagine|render)\s+/i.test(prompt);
      const romanImg = /(chobi|photo|image|img|picture).*(banao|banaw|banai|banaye|generate|create|draw|make)/i.test(prompt) ||
        /(banao|banaw|banai|banaye)\s+(ekta|ekti)?\s*(chobi|photo|image|img|picture)/i.test(prompt);
      const editImg = /(edit|modify|change|replace|remove|add|similar|variation|same style|same image|ছবি.*(এডিট|edit|পরিবর্তন|বদল|রিমুভ|মুছে|যোগ|একই রকম|মত|মতো)|এডিট|পরিবর্তন|বদলে|একই রকম|মত ছবি|মতো ছবি|এরকম ছবি|similar)/i.test(prompt);
      const attachedEdit = !!firstImg &&
        !/(বিশ্লেষণ|বর্ণনা|কী আছে|কি আছে|describe|analy[sz]e|explain|identify|what is|what's)/i.test(prompt) &&
        /(edit|এডিট|পরিবর্তন|বদল|সুন্দর|enhance|improve|background|ব্যাকগ্রাউন্ড|রিমুভ|remove|সরিয়ে|মুছে|যোগ|add|change|replace|similar|একই|মত|মতো|স্টাইল|style|color|কালার)/i.test(prompt);
      const isImageReq = !isMusicReq && !isVoiceReq && (!!slashImg || bnImg || justBnImg || enImg || romanImg || editImg || attachedEdit);

      if (isVoiceReq) {
        let voiceText = slashVoice ? prompt.slice(slashVoice[0].length).trim() : prompt;
        // Strip common command words to extract actual text to speak
        voiceText = voiceText
          .replace(/^(এটা|এটি|এই কথা|এই টেক্সট|এই লেখা)\s*/i, "")
          .replace(/(কে\s*)?(ভয়েস|ভইস|কণ্ঠ|কন্ঠ|voice|speech|audio)\s*(বানিয়ে|বানা|তৈরি|দাও|generate|create|make)\s*(দাও|দে|করো)?/gi, "")
          .replace(/(পড়ে|পড়ো|বলে|বলো)\s*(শোনাও|দাও|শোনা)/gi, "")
          .replace(/^(text\s*to\s*speech|tts)\s*:?\s*/i, "")
          .trim();
        if (!voiceText) voiceText = prompt;
        const assistantId = newId();
        pendingAssistantId = assistantId;
        appendMessage(activeId, {
          id: assistantId,
          role: "assistant",
          content: "ভয়েস তৈরি হচ্ছে… 🎙️",
          createdAt: Date.now(),
        });
        const audioUrl = await generateSpeech(voiceText);
        updateMessage(activeId, assistantId, {
          content: "এই নিন আপনার ভয়েস 🎙️",
          audioUrl,
        });
      } else if (isMusicReq) {
        const musicPrompt = slashMusic ? prompt.slice(slashMusic[0].length).trim() : prompt;
        const assistantId = newId();
        pendingAssistantId = assistantId;
        appendMessage(activeId, {
          id: assistantId,
          role: "assistant",
          content: "মিউজিক তৈরি হচ্ছে… 🎵 (৩০-৬০ সেকেন্ড সময় লাগতে পারে)",
          createdAt: Date.now(),
        });
        try {
          const audioUrl = await generateMusic(musicPrompt, 30);
          updateMessage(activeId, assistantId, {
            content: "এই নিন আপনার মিউজিক 🎵",
            audioUrl,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : "";
          const isPaywall = /paid_plan_required|payment_required|402/i.test(msg);
          updateMessage(activeId, assistantId, {
            content: isPaywall
              ? "দুঃখিত 🙏 মিউজিক জেনারেশন এখন আমাদের ফ্রি প্ল্যানে উপলব্ধ নেই (ElevenLabs Music API শুধু পেইড প্ল্যানে কাজ করে)। তবে আপনি `/voice <text>` দিয়ে ভয়েস বা `/image <prompt>` দিয়ে ছবি বানাতে পারেন।"
              : "মিউজিক বানাতে সমস্যা হয়েছে 😔 একটু পরে আবার চেষ্টা করুন।",
          });
        }
      } else if (isImageReq && !firstImg) {
        const imgPrompt = slashImg ? prompt.slice(slashImg[0].length).trim() : prompt;
        const assistantId = newId();
        pendingAssistantId = assistantId;
        appendMessage(activeId, {
          id: assistantId,
          role: "assistant",
          content: "ছবি তৈরি হচ্ছে… 🎨",
          imageFinal: false,
          createdAt: Date.now(),
        });
        await streamImage(imgPrompt, (imageUrl, isFinal) => {
          updateMessage(activeId, assistantId, {
            content: isFinal ? "এই নিন আপনার ছবি 🎨" : "ছবি তৈরি হচ্ছে… 🎨",
            imageUrl,
            imageFinal: isFinal,
          });
        });
      } else if (firstImg && isImageReq) {
        const assistantId = newId();
        pendingAssistantId = assistantId;
        appendMessage(activeId, {
          id: assistantId,
          role: "assistant",
          content: "ছবিটা এডিট হচ্ছে… 🎨",
          imageFinal: false,
          createdAt: Date.now(),
        });
        const editedUrl = await editImage(prompt, firstImg);
        updateMessage(activeId, assistantId, {
          content: "এই নিন এডিট করা ছবি 🎨",
          imageUrl: editedUrl,
          imageFinal: true,
        });
      } else {
        const history = messages.slice(-12).map((m) => ({ role: m.role, content: m.content }));
        const currentMode = getActiveMode();
        const res = await callAi({
          data: { prompt, modeId: currentMode?.id, history, imageDataUrl: firstImg, imageDataUrls: imgs.length > 1 ? imgs : undefined },
        });
        const answer = res.error || !res.response
          ? (res.error ?? "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏")
          : res.response;
        appendMessage(activeId, { id: newId(), role: "assistant", content: answer, createdAt: Date.now() });
      }
    } catch (e) {
      const content = e instanceof Error && e.message ? e.message : "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏";
      if (pendingAssistantId) {
        updateMessage(activeId, pendingAssistantId, { content, imageFinal: true });
      } else {
        appendMessage(activeId, { id: newId(), role: "assistant", content, createdAt: Date.now() });
      }
    } finally {
      setIsLoading(false);
      abortRef.current = null;
    }
  };

  const stop = () => abortRef.current?.abort();
  const isEmpty = !thread || thread.messages.length === 0;

  return (
    <div className="relative flex h-full flex-1 flex-col">
      <AnnouncementBanner />

      {/* Top bar — minimal, Claude/Perplexity-style */}
      <div className="flex items-center justify-between border-b border-border/40 px-4 md:px-6 py-3 backdrop-blur-sm">
        <div className="flex items-center gap-2 text-sm min-w-0">
          {activeMode ? (
            <>
              <span className="text-base">{activeMode.emoji}</span>
              <span className="font-medium text-foreground/90 truncate">{activeMode.name}</span>
            </>
          ) : (
            <span className="text-muted-foreground">MHN GPT</span>
          )}
          {profile?.is_pro && proSystemEnabled && (
            <span className="ml-1 flex items-center gap-1 rounded-md bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-400/20">
              <Diamond className="h-2.5 w-2.5" /> PRO
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!profile && (
            <span className="hidden sm:inline text-[11px] text-muted-foreground/70 tabular-nums">
              {freeCount} / {FREE_LIMIT} free
            </span>
          )}
          {proSystemEnabled && !profile?.is_pro && (
            <button
              onClick={() => setShowPro(true)}
              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-amber-600 px-3 py-1.5 text-xs font-bold text-black shadow-[0_4px_16px_oklch(0.85_0.18_85/0.25)] hover:shadow-[0_6px_20px_oklch(0.85_0.18_85/0.35)] transition-shadow"
            >
              <Diamond className="h-3 w-3" /> Upgrade
            </button>
          )}
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        {isEmpty && !isLoading ? (
          <div className="flex min-h-full flex-col items-center justify-center px-4 py-8">
            <div className="w-full max-w-2xl">
              <ModeWelcome mode={activeMode} userName={profile?.name ?? userName} onPick={(p) => send(p)} />
              <div className="mt-6">
                <PromptDock
                  inline
                  value={input}
                  onChange={setInput}
                  onSubmit={(img) => send(undefined, img)}
                  onStop={stop}
                  isStreaming={isLoading}
                  placeholder={activeMode?.placeholder ?? undefined}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-3xl space-y-8 px-4 md:px-6 py-8 md:py-10">
            <AnimatePresence initial={false}>
              {messages.map((m) => (
                <MessageBubble key={m.id} message={m} userName={profile?.name ?? userName} />
              ))}
            </AnimatePresence>
            {isLoading && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-3 md:gap-4 pt-1"
              >
                <div className="shrink-0 pt-0.5">
                  <MhnLogo size={28} ring={false} />
                </div>
                <div className="flex items-center pt-1">
                  <TypingIndicator />
                </div>
              </motion.div>
            )}
          </div>
        )}
      </div>

      {!isEmpty && (
        <PromptDock
          value={input}
          onChange={setInput}
          onSubmit={(img) => send(undefined, img)}
          onStop={stop}
          isStreaming={isLoading}
          placeholder={activeMode?.placeholder ?? undefined}
        />
      )}

      <LoginModal open={!!showLogin} onClose={() => setShowLogin(null)} reason={showLogin ?? undefined} />
      <GetProModal open={showPro} onClose={() => setShowPro(false)} />
    </div>
  );
}
