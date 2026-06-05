export function TypingIndicator() {
  return (
    <div className="flex items-center gap-2">
      <span className="relative inline-flex h-2 w-2">
        <span className="absolute inset-0 rounded-full bg-primary animate-ping opacity-60" />
        <span className="relative h-2 w-2 rounded-full bg-primary" />
      </span>
      <span className="text-sm text-muted-foreground font-medium animate-shimmer-text bg-clip-text">
        Thinking
        <span className="inline-block animate-pulse">…</span>
      </span>
    </div>
  );
}
