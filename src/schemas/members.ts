import { z } from "zod";

// スプレッドシートの「メンバー表」と同じ項目
export const memberSchema = z.object({
  name: z.string(),
  call: z.string(),
  email: z.string().optional(),
});

export type Member = z.infer<typeof memberSchema>;

export const membersSchema = z.object({ members: z.array(memberSchema) });
