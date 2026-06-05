export function TypingIndicator() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="relative inline-flex h-2 w-2">
        <span className="absolute inset-0 rounded-full bg-primary opacity-60 animate-ping" />
        <span className="relative h-2 w-2 rounded-full bg-primary" />
      </span>
      <span className="text-sm text-muted-foreground font-medium">
        Thinking<span className="animate-pulse">…</span>
      </span>
    </div>
  );
}
