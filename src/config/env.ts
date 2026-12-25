import "server-only";
import { z } from "zod";

const DIFY_DEFAULT_BASE_URL = "https://api.dify.ai/v1";

const difyEnvSchema = z
  .object({
    DIFY_API_KEY: z
      .string("DIFY_API_KEYが設定されていません（.env.local）")
      .min(1, "DIFY_API_KEYが設定されていません（.env.local）"),
    DIFY_API_BASE_URL: z.string().optional(),
  })
  .transform((env) => ({
    baseUrl: (env.DIFY_API_BASE_URL || DIFY_DEFAULT_BASE_URL).replace(
      /\/$/,
      "",
    ),
    apiKey: env.DIFY_API_KEY,
  }));

const GAS_ENV_MESSAGE =
  "GAS_WEBAPP_URLとGAS_SHARED_SECRETを設定してください（.env.local）";

const gasEnvSchema = z
  .object({
    GAS_WEBAPP_URL: z.string(GAS_ENV_MESSAGE).min(1, GAS_ENV_MESSAGE),
    GAS_SHARED_SECRET: z.string(GAS_ENV_MESSAGE).min(1, GAS_ENV_MESSAGE),
  })
  .transform((env) => ({
    url: env.GAS_WEBAPP_URL,
    secret: env.GAS_SHARED_SECRET,
  }));

export type DifyConfig = z.infer<typeof difyEnvSchema>;
export type GasConfig = z.infer<typeof gasEnvSchema>;

export function difyConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): DifyConfig {
  const parsed = difyEnvSchema.safeParse(env);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
  return parsed.data;
}

export function gasConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): GasConfig {
  const parsed = gasEnvSchema.safeParse(env);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
  return parsed.data;
}

export function gasConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return gasEnvSchema.safeParse(env).success;
}
