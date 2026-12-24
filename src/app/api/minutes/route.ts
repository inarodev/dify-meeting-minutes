import { difyConfigFromEnv } from "@/config/env";
import { streamMinutes } from "@/lib/minutes-stream";
import { errorMessage } from "@/lib/utils";
import { getMembers } from "@/queries/members";
import { minutesRequestSchema } from "@/schemas/minutes";

export async function POST(request: Request) {
  const parsed = minutesRequestSchema.safeParse(
    Object.fromEntries(await request.formData()),
  );
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message },
      { status: 400 },
    );
  }

  let cfg;
  try {
    cfg = difyConfigFromEnv();
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }

  const { file, meeting_date, glossary } = parsed.data;
  const { members } = await getMembers();
  const stream = streamMinutes(
    cfg,
    { file, meetingDate: meeting_date, glossary, members },
    request.signal,
  );
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      // 途中のサーバーがまとめて送らないようにする
      "X-Content-Type-Options": "nosniff",
    },
  });
}
