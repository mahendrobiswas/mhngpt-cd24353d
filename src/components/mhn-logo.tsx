import { motion } from "framer-motion";
import logoAsset from "@/assets/team-mhn-logo.png.asset.json";

interface MhnLogoProps {
  size?: number;
  animated?: boolean;
  ring?: boolean;
}

export function MhnLogo({ size = 56, animated = false, ring = true }: MhnLogoProps) {
  const inner = (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
    >
      {ring && (
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background: "var(--gradient-neon)",
            padding: Math.max(1, Math.round(size * 0.03)),
          }}
        >
          <div className="h-full w-full rounded-full bg-background" />
        </div>
      )}
      <img
        src={logoAsset.url}
        alt="MHN GPT"
        width={size}
        height={size}
        className="absolute inset-0 h-full w-full rounded-full object-cover"
        style={{
          padding: ring ? Math.max(1, Math.round(size * 0.03)) : 0,
          filter: "drop-shadow(0 0 12px oklch(0.78 0.18 200 / 0.25))",
        }}
        draggable={false}
      />
    </div>
  );

  if (!animated) return inner;

  return (
    <motion.div
      initial={{ scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.8, ease: "easeOut" }}
      className="animate-pulse-glow"
    >
      {inner}
    </motion.div>
  );
}
