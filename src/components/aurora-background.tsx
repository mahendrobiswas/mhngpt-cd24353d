export function AuroraBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
      <div className="absolute inset-0 bg-aurora" />
      <div
        className="absolute -top-32 -left-32 h-[420px] w-[420px] rounded-full animate-float-orb"
        style={{
          background:
            "radial-gradient(circle, oklch(0.78 0.18 200 / 0.35), transparent 70%)",
          filter: "blur(40px)",
        }}
      />
      <div
        className="absolute top-1/3 -right-40 h-[520px] w-[520px] rounded-full animate-float-orb"
        style={{
          animationDelay: "-6s",
          background:
            "radial-gradient(circle, oklch(0.65 0.25 305 / 0.32), transparent 70%)",
          filter: "blur(50px)",
        }}
      />
      <div
        className="absolute bottom-0 left-1/3 h-[380px] w-[380px] rounded-full animate-float-orb"
        style={{
          animationDelay: "-12s",
          background:
            "radial-gradient(circle, oklch(0.72 0.24 350 / 0.22), transparent 70%)",
          filter: "blur(50px)",
        }}
      />
      {/* subtle grid */}
      <div
        className="absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            "linear-gradient(oklch(1 0 0) 1px, transparent 1px), linear-gradient(90deg, oklch(1 0 0) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
    </div>
  );
}
