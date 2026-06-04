import { motion } from "framer-motion";
import { MhnLogo } from "./mhn-logo";

const BRAND = "MHN GPT";

export function LoadingScreen() {
  return (
    <motion.div
      key="loading"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04, filter: "blur(8px)" }}
      transition={{ duration: 0.7, ease: [0.65, 0, 0.35, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background overflow-hidden"
    >
      {/* Ambient gradient layers */}
      <div className="pointer-events-none absolute inset-0 bg-aurora opacity-70" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 50% at 50% 55%, oklch(0.72 0.14 50 / 0.18), transparent 70%)",
        }}
      />

      {/* Floating dust particles */}
      <div className="pointer-events-none absolute inset-0">
        {Array.from({ length: 18 }).map((_, i) => {
          const left = (i * 53) % 100;
          const delay = (i % 6) * 0.6;
          const duration = 8 + (i % 5) * 1.5;
          const size = 1.5 + (i % 3);
          return (
            <span
              key={i}
              className="absolute rounded-full bg-primary/40"
              style={{
                left: `${left}%`,
                bottom: `-${size * 4}px`,
                width: size,
                height: size,
                filter: "blur(0.5px)",
                animation: `dust-drift ${duration}s ease-in-out ${delay}s infinite`,
              }}
            />
          );
        })}
      </div>

      {/* Logo */}
      <motion.div
        initial={{ opacity: 0, scale: 0.7, filter: "blur(20px)" }}
        animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
        transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        className="relative"
      >
        <motion.div
          animate={{ scale: [1, 1.18, 1], opacity: [0.4, 0.85, 0.4] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
          className="absolute inset-0 -m-12 rounded-full bg-neon-gradient blur-3xl"
        />
        <motion.div
          animate={{ y: [-4, 4, -4] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
        >
          <MhnLogo size={104} animated />
        </motion.div>
      </motion.div>

      {/* Letter-by-letter brand reveal */}
      <div className="font-display mt-10 flex items-baseline gap-[0.05em] text-5xl font-medium tracking-tight md:text-6xl">
        {BRAND.split("").map((char, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, y: 24, filter: "blur(10px)" }}
            animate={{
              opacity: 1,
              y: 0,
              filter: "blur(0px)",
              textShadow: [
                "0 0 0px oklch(0.82 0.11 80 / 0)",
                "0 0 18px oklch(0.82 0.11 80 / 0.6)",
                "0 0 0px oklch(0.82 0.11 80 / 0)",
              ],
            }}
            transition={{
              opacity: { delay: 0.6 + i * 0.08, duration: 0.5, ease: "easeOut" },
              y: { delay: 0.6 + i * 0.08, duration: 0.5, ease: "easeOut" },
              filter: { delay: 0.6 + i * 0.08, duration: 0.5, ease: "easeOut" },
              textShadow: {
                delay: 0.6 + i * 0.08,
                duration: 1.4,
                ease: "easeInOut",
              },
            }}
            className="text-neon-gradient inline-block"
            style={{ minWidth: char === " " ? "0.3em" : undefined }}
          >
            {char === " " ? "\u00A0" : char}
          </motion.span>
        ))}
      </div>

      {/* Credit */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.6, duration: 0.8, ease: "easeOut" }}
        className="mt-6 text-[0.7rem] font-sans uppercase tracking-[0.4em] text-muted-foreground/70"
      >
        By MAHENDRO
      </motion.div>

      {/* Subtle loading dots */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.4, duration: 0.6 }}
        className="mt-8 flex gap-1.5"
      >
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="h-1 w-1 rounded-full bg-primary/70"
            animate={{ opacity: [0.2, 1, 0.2], scale: [0.8, 1.3, 0.8] }}
            transition={{
              duration: 1.4,
              repeat: Infinity,
              delay: i * 0.2,
              ease: "easeInOut",
            }}
          />
        ))}
      </motion.div>
    </motion.div>
  );
}
