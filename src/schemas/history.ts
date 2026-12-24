import { z } from "zod";

export const meetingRowSchema = z.object({
  id: z.string(),
  heldAt: z.string(),
  title: z.string(),
  meetingType: z.string(),
  participants: z.string(),
  decisionsSummary: z.string(),
  docUrl: z.string(),
  registeredAt: z.string(),
});

export type MeetingRow = z.infer<typeof meetingRowSchema>;

/** 会議一覧（新しい順）と、スプレッドシートのURL */
export const historySchema = z.object({
  meetings: z.array(meetingRowSchema),
  spreadsheetUrl: z.string().default(""),
});

export type History = z.infer<typeof historySchema>;
