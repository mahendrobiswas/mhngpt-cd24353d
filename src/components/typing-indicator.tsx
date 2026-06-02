export function TypingIndicator() {
  return (
    <div className="flex items-end gap-1 h-6">
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className="wave-bar w-1 rounded-full bg-neon-gradient"
          style={{
            height: "100%",
            animationDelay: `${i * 0.12}s`,
          }}
        />
      ))}
      <span className="ml-2 text-xs text-muted-foreground font-mono tracking-wider">
        thinking
      </span>
    </div>
  );
}
