import type { MeetingType } from "@/schemas/minutes";

/** 音声の中で、1行ずつ話し始めた時刻と話し終えた時刻（ミリ秒） */
export type Timed = {
  speaker: string;
  name: string;
  text: string;
  startMs: number;
  endMs: number;
};

export type Pattern = {
  id: string;
  pattern: string;
  meeting_type: MeetingType;
  held_at: string;
  // 話す人（src/data/members.jsonの呼ばれ方）。最初の人が進行役
  speakers: string[];
  noise?: boolean;
  // 会議の内容（何について話すか）
  topic: string;
  // このパターンで台本に必ず入れること
  must: string[];
};

export type Pcm = { sampleRate: number; samples: Int16Array };
