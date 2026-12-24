import type { z } from "zod";

/** フォームの入力欄ごとのエラー。1つの欄にいくつもあるときは最初の1つだけ見せる */
export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues)
    errors[issue.path.join(".")] ??= issue.message;
  return errors;
}
