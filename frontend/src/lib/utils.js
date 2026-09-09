import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/** Stored lines are 10, 20, 30. Show 1, 2, 3 on screen. */
export function displayLineNo(lineNo) {
  const value = Number(lineNo);
  if (!Number.isFinite(value) || value <= 0) return lineNo ?? "—";
  if (value % 10 === 0) return value / 10;
  return value;
}
