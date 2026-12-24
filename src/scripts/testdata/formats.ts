// 台本から、文字起こしのファイル（txt・md・vtt・docxとpdfの元のHTML）を作る
import type { People, Scenario } from "@/scripts/testdata/scenario";
import { peopleByCall } from "@/scripts/testdata/scenario";

/** 音声の中で、1行ずつ話し始めた時刻と話し終えた時刻（ミリ秒） */
export type Timed = {
  speaker: string;
  name: string;
  text: string;
  startMs: number;
  endMs: number;
};

const fullName = (people: People, call: string) =>
  peopleByCall(people).get(call)?.name ?? call;

function header(s: Scenario, people: People): string[] {
  const names = s.speakers.map((call) => fullName(people, call)).join("、");
  return [`会議名：${s.title}`, `日時：${s.held_at}`, `参加者：${names}`];
}

/** メモ帳で書いたような文字起こし。会議名・日時・参加者の見出しと、「名前：発言」の行 */
export function toTxt(s: Scenario, people: People): string {
  return (
    [
      ...header(s, people),
      "",
      ...s.lines.map((l) => `${l.speaker}：${l.text}`),
    ].join("\n") + "\n"
  );
}

export function toMarkdown(s: Scenario, people: People): string {
  const [, date, members] = header(s, people);
  const lines = s.lines.map((l) => `**${l.speaker}**：${l.text}`);
  return [
    `# ${s.title}`,
    "",
    `- ${date}`,
    `- ${members}`,
    "",
    "## 発言",
    "",
    ...lines.flatMap((l) => [l, ""]),
  ].join("\n");
}

/** 00:01:02.345の形 */
export function vttTime(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(ms % 1000, 3)}`;
}

/** 1行の発言を文（。？！）ごとに分け、話している時間を文字数で割り振る。字幕は文ごとに出るため */
export function splitCues(line: Timed): Timed[] {
  const sentences = line.text
    .match(/[^。？！?!]+[。？！?!]?/g)
    ?.map((t) => t.trim())
    .filter(Boolean) ?? [line.text];
  const total = sentences.reduce((n, t) => n + t.length, 0);
  let at = line.startMs;
  return sentences.map((text, i) => {
    const end =
      i === sentences.length - 1
        ? line.endMs
        : at + Math.round(((line.endMs - line.startMs) * text.length) / total);
    const cue = { ...line, text, startMs: at, endMs: end };
    at = end;
    return cue;
  });
}

/**
 * WebVTTの字幕ファイル。
 * zoom：番号付きで、本文が「名前: 発言」。teams：番号なしで、本文が「<v 名前>発言</v>」
 */
export function toVtt(timed: Timed[], style: "zoom" | "teams"): string {
  const cues = timed.flatMap(splitCues);
  const blocks = cues.map((c, i) => {
    const timing = `${vttTime(c.startMs)} --> ${vttTime(c.endMs)}`;
    return style === "zoom"
      ? `${i + 1}\n${timing}\n${c.name}: ${c.text}`
      : `${timing}\n<v ${c.name}>${c.text}</v>`;
  });
  return ["WEBVTT", "", ...blocks.flatMap((b) => [b, ""])].join("\n");
}

const escapeHtml = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Word（docx）とPDFの元にするHTML */
export function toHtml(s: Scenario, people: People): string {
  const [, date, members] = header(s, people);
  const lines = s.lines.map(
    (l) => `<p><b>${escapeHtml(l.speaker)}</b>：${escapeHtml(l.text)}</p>`,
  );
  return [
    "<!DOCTYPE html>",
    '<html lang="ja"><head><meta charset="utf-8">',
    `<title>${escapeHtml(s.title)}</title>`,
    '<style>body{font-family:"Hiragino Sans",sans-serif;font-size:11pt;line-height:1.7;margin:24mm}h1{font-size:16pt}</style>',
    "</head><body>",
    `<h1>${escapeHtml(s.title)}</h1>`,
    `<p>${escapeHtml(date)}<br>${escapeHtml(members)}</p>`,
    ...lines,
    "</body></html>",
  ].join("\n");
}
