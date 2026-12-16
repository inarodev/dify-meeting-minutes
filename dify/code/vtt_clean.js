// Difyのコードノード「vttの時刻の行を取り除く」（JavaScript）
// ZoomやTeamsの字幕ファイル（WebVTT）から、番号・時刻・タグを取り除き、「名前：発言」の行にする。
// Difyの文書抽出もvttを読めるが、話者のタグがないZoomの形式では最初の字幕をくり返してしまうため、ここで読む。
//   Zoom： 「1」「00:00:01.000 --> 00:00:03.000」「田中: おはようございます」
//   Teams：「00:00:01.000 --> 00:00:03.000」「<v 田中>おはようございます</v>」

const TIMING = /^(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{3}\s+-->\s+(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{3}/;
const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&nbsp;": " ", "&quot;": '"', "&#39;": "'" };

function decode(text) {
  return text.replace(/&(amp|lt|gt|nbsp|quot|#39);/g, (m) => ENTITIES[m]);
}

/** 字幕1つ分の行から、話者と発言を取り出す */
function parseCue(lines) {
  const joined = lines.join(" ");
  let speaker = "";
  // Teams：<v 名前>発言</v>（<v.loud 名前>のようにクラスが付くこともある）
  const voice = joined.match(/<v(?:\.[\w.-]+)?\s+([^>]+)>/);
  if (voice) speaker = voice[1].trim();
  // タグ（<v>・<c>・<i>・<00:00:01.000>など）を取り除く
  let text = decode(joined.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
  // Zoom：「名前: 発言」。名前に「:」を含まない、短い先頭部分だけを話者とみなす
  if (!speaker) {
    const zoom = text.match(/^([^:：]{1,30})[:：]\s*(.+)$/);
    if (zoom) {
      speaker = zoom[1].trim();
      text = zoom[2].trim();
    }
  }
  return { speaker, text };
}

function main({ body }) {
  const source = String(body || "").replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  if (!source.trim()) return { text: "", cue_count: 0, is_vtt: "no" };

  const blocks = source.split(/\n{2,}/);
  const isVtt = /^WEBVTT/.test(source.trim()) || blocks.some((b) => b.split("\n").some((l) => TIMING.test(l.trim())));
  const cues = [];
  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const at = lines.findIndex((l) => TIMING.test(l));
    // 時刻の行がないブロック（WEBVTTの見出し、NOTE、STYLE、REGION）は読み飛ばす
    if (at === -1) continue;
    const cue = parseCue(lines.slice(at + 1));
    if (cue.text) cues.push(cue);
  }

  // 同じ人の続けての発言は1行にまとめる
  const merged = [];
  for (const cue of cues) {
    const last = merged[merged.length - 1];
    // 日本語の文（。？！で終わる）のあとは空白を入れずにつなぐ
    if (last && cue.speaker && last.speaker === cue.speaker) last.text += (/[。？！、]$/.test(last.text) ? "" : " ") + cue.text;
    else merged.push({ speaker: cue.speaker, text: cue.text });
  }
  const text = merged.map((c) => (c.speaker ? c.speaker + "：" + c.text : c.text)).join("\n");
  return { text, cue_count: cues.length, is_vtt: isVtt ? "yes" : "no" };
}
