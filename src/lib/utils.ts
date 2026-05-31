import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDisplayDate(value: Date | string) {
  return new Intl.DateTimeFormat("hi-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(new Date(value));
}

export function assertNever(value: never): never {
  throw new Error(`Unhandled value: ${value}`);
}
