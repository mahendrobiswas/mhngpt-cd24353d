import { motion } from "framer-motion";

interface MhnLogoProps {
  size?: number;
  animated?: boolean;
}

export function MhnLogo({ size = 56, animated = false }: MhnLogoProps) {
  const inner = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="mhn-grad" x1="0" y1="0" x2="64" y2="64">
          <stop offset="0%" stopColor="oklch(0.82 0.18 200)" />
          <stop offset="100%" stopColor="oklch(0.65 0.25 305)" />
        </linearGradient>
        <filter id="mhn-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle
        cx="32"
        cy="32"
        r="28"
        stroke="url(#mhn-grad)"
        strokeWidth="1.5"
        opacity="0.4"
      />
      <circle
        cx="32"
        cy="32"
        r="22"
        stroke="url(#mhn-grad)"
        strokeWidth="1"
        opacity="0.25"
      />
      <g filter="url(#mhn-glow)">
        <path
          d="M18 44 V22 L26 36 L32 28 L38 36 L46 22 V44"
          stroke="url(#mhn-grad)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="32" cy="32" r="2.2" fill="url(#mhn-grad)" />
      </g>
    </svg>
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
