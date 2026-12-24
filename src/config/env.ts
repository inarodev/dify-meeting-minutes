import "server-only";
import { z } from "zod";

const DIFY_DEFAULT_BASE_URL = "https://api.dify.ai/v1";

const difyEnvSchema = z.object({
  DIFY_API_KEY: z
    .string("DIFY_API_KEYが設定されていません（.env.local）")
    .min(1, "DIFY_API_KEYが設定されていません（.env.local）"),
  DIFY_API_BASE_URL: z.string().optional(),
});

const GAS_ENV_MESSAGE =
  "GAS_WEBAPP_URLとGAS_SHARED_SECRETを設定してください（.env.local）";

const gasEnvSchema = z.object({
  GAS_WEBAPP_URL: z.string(GAS_ENV_MESSAGE).min(1, GAS_ENV_MESSAGE),
  GAS_SHARED_SECRET: z.string(GAS_ENV_MESSAGE).min(1, GAS_ENV_MESSAGE),
});

export type DifyConfig = { baseUrl: string; apiKey: string };
export type GasConfig = { url: string; secret: string };

export function difyConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): DifyConfig {
  const parsed = difyEnvSchema.safeParse(env);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
  const baseUrl = parsed.data.DIFY_API_BASE_URL || DIFY_DEFAULT_BASE_URL;
  return {
    baseUrl: baseUrl.replace(/\/$/, ""),
    apiKey: parsed.data.DIFY_API_KEY,
  };
}

export function gasConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): GasConfig {
  const parsed = gasEnvSchema.safeParse(env);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
  return {
    url: parsed.data.GAS_WEBAPP_URL,
    secret: parsed.data.GAS_SHARED_SECRET,
  };
}

export function gasConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return gasEnvSchema.safeParse(env).success;
}
