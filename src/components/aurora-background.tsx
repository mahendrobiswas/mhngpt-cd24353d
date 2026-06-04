export function AuroraBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
      <div className="absolute inset-0 bg-aurora opacity-70" />
      <div
        className="absolute -top-32 -left-32 h-[420px] w-[420px] rounded-full animate-float-orb"
        style={{
          background:
            "radial-gradient(circle, oklch(0.88 0.06 85 / 0.14), transparent 70%)",
          filter: "blur(60px)",
        }}
      />
      <div
        className="absolute top-1/3 -right-40 h-[480px] w-[480px] rounded-full animate-float-orb"
        style={{
          animationDelay: "-7s",
          background:
            "radial-gradient(circle, oklch(0.72 0.14 50 / 0.14), transparent 70%)",
          filter: "blur(70px)",
        }}
      />
      <div
        className="absolute bottom-0 left-1/3 h-[360px] w-[360px] rounded-full animate-float-orb"
        style={{
          animationDelay: "-12s",
          background:
            "radial-gradient(circle, oklch(0.82 0.11 80 / 0.1), transparent 70%)",
          filter: "blur(60px)",
        }}
      />
      {/* subtle grain */}
      <div
        className="absolute inset-0 opacity-[0.02]"
        style={{
          backgroundImage:
            "linear-gradient(oklch(1 0 0) 1px, transparent 1px), linear-gradient(90deg, oklch(1 0 0) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
        }}
      />
    </div>
  );
}
