// Difyのコードノード「本文を整える」（JavaScript）
// 書き起こし・抽出した文字を整え、読み取れたかを判定する。あわせて、LLMに渡す材料を作る。
//   reference_date：期限の「来週の金曜」などを日付にするときの基準日（入力の会議の日。なければ今日）
//   calendar：基準日から先の日付と曜日の早見表（LLMは日付の計算を間違えやすいため、表を渡す）
//   members_text：メンバー表（名前と呼ばれ方）
//   glossary_text：用語・参加者のメモ（社外の人・社名など。固有名詞の書き方をそろえるのに使う）
// nowはテストで「今日」を決めるための入力（Difyでは渡さない）

const MAX_CHARS = 60000; // これより長い本文は切る（Difyのコードノードが返せる文字数の上限に余裕を持たせる）
const HEAD_CHARS = 4000; // 会議の種類の判定に使う冒頭の文字数
const MIN_CHARS = 20; // これより短ければ「読み取れなかった」とする
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
// 日本語の文字（かな・漢字・句読点・かっこなど）。書き起こしが「制作 に 入る 前」のように
// 単語ごとに空白を入れて返すことがあるため、日本語の前後の空白を取り除くのに使う
const JA = "ぁ-んァ-ヶー一-龠々〆〇、。，．！？「」『』（）・：…";
const SPACE_AFTER_JA = new RegExp("([" + JA + "])[ \u3000]+(?=[" + JA + "A-Za-z0-9])", "g");
const SPACE_BEFORE_JA = new RegExp("([A-Za-z0-9])[ \u3000]+(?=[" + JA + "])", "g");

/** 日付はUTCの0時のDateで扱う（タイムゾーンで日がずれないようにするため） */
function utcDate(y, m, d) {
  return new Date(Date.UTC(y, m - 1, d));
}

function todayJst(now) {
  const t = now ? new Date(now) : new Date();
  const jst = new Date(t.getTime() + 9 * 60 * 60 * 1000);
  return utcDate(jst.getUTCFullYear(), jst.getUTCMonth() + 1, jst.getUTCDate());
}

function parseDate(text) {
  const m = String(text || "").trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  const date = utcDate(Number(m[1]), Number(m[2]), Number(m[3]));
  // 2月30日のような存在しない日付は使わない
  return date.getUTCMonth() + 1 === Number(m[2]) && date.getUTCDate() === Number(m[3]) ? date : null;
}

function addDays(date, days) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function iso(date) {
  return date.toISOString().slice(0, 10);
}

function label(date) {
  return iso(date) + "（" + WEEKDAYS[date.getUTCDay()] + "）";
}

/** 今週・来週・再来週（月曜はじまり）の日付と、今月末・来月末 */
function calendar(ref) {
  const monday = addDays(ref, -((ref.getUTCDay() + 6) % 7));
  const week = (offset) => {
    const days = [];
    for (let i = 0; i < 7; i++) days.push(label(addDays(monday, offset * 7 + i)));
    return days.join(" ");
  };
  const endOfMonth = (offset) => utcDate(ref.getUTCFullYear(), ref.getUTCMonth() + 2 + offset, 0);
  return [
    "基準日（今日）：" + label(ref),
    "明日：" + label(addDays(ref, 1)),
    "今週：" + week(0),
    "来週：" + week(1),
    "再来週：" + week(2),
    "今月末：" + label(endOfMonth(0)),
    "来月末：" + label(endOfMonth(1)),
  ].join("\n");
}

/** メンバー表の行（「名前（呼ばれ方）」か「名前,呼ばれ方」）を読む。呼ばれ方がなければ苗字（空白の前） */
function parseMembers(text) {
  const members = [];
  String(text || "")
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-・*]\s*/, "").trim())
    .filter(Boolean)
    .forEach((line) => {
      let m = line.match(/^(.+?)\s*[（(](?:呼ばれ方[:：])?\s*(.+?)[)）]$/);
      if (!m) m = line.match(/^(.+?)\s*[,，、]\s*(.+)$/);
      const name = (m ? m[1] : line).trim();
      const call = (m ? m[2] : name.split(/\s+/)[0]).trim();
      if (name) members.push({ name: name, call: call });
    });
  return members;
}

function main({ text, members, meeting_date, glossary, now }) {
  let transcript = String(text || "")
    .replace(/\r\n?/g, "\n")
    .replace(/[​-‍﻿]/g, "")
    .replace(SPACE_AFTER_JA, "$1")
    .replace(SPACE_BEFORE_JA, "$1")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const charCount = transcript.replace(/\s/g, "").length;
  const truncated = transcript.length > MAX_CHARS;
  if (truncated) transcript = transcript.slice(0, MAX_CHARS) + "\n（長すぎるため、ここから先は省略）";

  const ref = parseDate(meeting_date) || todayJst(now);
  const list = parseMembers(members);
  return {
    transcript: transcript,
    status: charCount >= MIN_CHARS ? "ok" : "empty",
    char_count: charCount,
    truncated: truncated ? "yes" : "no",
    head: transcript.slice(0, HEAD_CHARS),
    reference_date: iso(ref),
    calendar: calendar(ref),
    glossary_text: String(glossary || "").trim().slice(0, 1000) || "（なし）",
    members_text: list.length
      ? list.map((p) => "- " + p.name + "（呼ばれ方：" + p.call + "）").join("\n")
      : "（メンバー表なし）",
  };
}
