import { z } from "zod";

/** GASのウェブアプリの応答（gas/webapp.js）。失敗したときはokがfalseで、errorに理由が入る */
export const gasResponseSchema = z.object({
  ok: z.boolean(),
  error: z.string().optional(),
});
