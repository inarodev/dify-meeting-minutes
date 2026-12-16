// Difyのコードノード「テンプレートを選ぶ」（JavaScript）
// 会議の種類の判定（LLM）の答えから、議事録のテンプレート（見出し）を選ぶ。
// 判定に失敗したときや、決めた名前以外が来たときは「その他」にする。
// テンプレートの中身は、DSLを作るときにdify/templates/*.mdから差し込む

const TEMPLATES = /* @templates */ {};

// 会議の種類（src/lib/meeting-types.tsと同じ名前）→ テンプレートのファイル名
const TYPES = {
  "社内定例": "regular",
  "お客さんとの打ち合わせ": "client",
  "1on1・面談": "one-on-one",
  "ブレスト": "brainstorm",
  "その他": "other",
};

// classified_type：会議の種類の判定（LLM）が選んだ名前
function main({ classified_type }) {
  const asked = String(classified_type || "").trim();
  const name = Object.prototype.hasOwnProperty.call(TYPES, asked) ? asked : "その他";
  return { meeting_type: name, template: TEMPLATES[TYPES[name]] || "" };
}
