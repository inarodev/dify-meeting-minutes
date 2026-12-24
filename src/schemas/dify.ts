import { z } from "zod";

export const uploadedFileSchema = z.object({
  id: z.string(),
  name: z.string().nullish(),
  size: z.number().nullish(),
  extension: z.string().nullish(),
  mime_type: z.string().nullish(),
});

export type UploadedFile = z.infer<typeof uploadedFileSchema>;

/** ストリーミングで届くイベント。eventはworkflow_started・node_started・node_finished・workflow_finishedなど */
export const workflowEventSchema = z.object({
  event: z.string(),
  task_id: z.string().optional(),
  workflow_run_id: z.string().optional(),
  data: z.record(z.string(), z.unknown()).nullish(),
  // event: "error"のとき
  status: z.number().optional(),
  code: z.string().optional(),
  message: z.string().optional(),
});

export type WorkflowEvent = z.infer<typeof workflowEventSchema>;

export const difyErrorSchema = z.object({
  code: z.string().optional(),
  message: z.string().optional(),
});
