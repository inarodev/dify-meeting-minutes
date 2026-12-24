// 会議の種類。Difyの判定（src/dify/workflow.ts）、テンプレート（dify/templates/）、画面、評価で同じ名前を使う
export const MEETING_TYPES = [
  "社内定例",
  "お客さんとの打ち合わせ",
  "1on1・面談",
  "ブレスト",
  "その他",
] as const;

export type MeetingType = (typeof MEETING_TYPES)[number];
