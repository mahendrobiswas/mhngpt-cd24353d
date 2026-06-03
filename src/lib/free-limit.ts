export const FREE_LIMIT = 30;
const KEY = "mhn-gpt::free-count";

export function getFreeCount(): number {
  if (typeof window === "undefined") return 0;
  return Number(localStorage.getItem(KEY) ?? "0");
}
export function incFreeCount(): number {
  const next = getFreeCount() + 1;
  localStorage.setItem(KEY, String(next));
  return next;
}
