export function AuroraBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
      <div className="absolute inset-0 bg-aurora opacity-60" />
      <div
        className="absolute -top-32 -left-32 h-[360px] w-[360px] rounded-full animate-float-orb"
        style={{
          background:
            "radial-gradient(circle, oklch(0.78 0.18 200 / 0.14), transparent 70%)",
          filter: "blur(50px)",
        }}
      />
      <div
        className="absolute top-1/3 -right-40 h-[420px] w-[420px] rounded-full animate-float-orb"
        style={{
          animationDelay: "-6s",
          background:
            "radial-gradient(circle, oklch(0.65 0.25 305 / 0.12), transparent 70%)",
          filter: "blur(60px)",
        }}
      />
      {/* subtle grid */}
      <div
        className="absolute inset-0 opacity-[0.025]"
        style={{
          backgroundImage:
            "linear-gradient(oklch(1 0 0) 1px, transparent 1px), linear-gradient(90deg, oklch(1 0 0) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
    </div>
  );
}
