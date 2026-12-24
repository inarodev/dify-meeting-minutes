import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** catchで受け取った値から、画面に出す説明を取り出す（Error以外が投げられることもあるため） */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
