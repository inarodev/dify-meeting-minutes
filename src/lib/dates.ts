// 日付の入力の範囲（年の欄に「11」と入れて0011年になるような誤りを防ぐ）
export const DATE_MIN = "2000-01-01";
export const DATE_MAX = "2099-12-31";

/** YYYY-MM-DDで、範囲内の実在する日付ならtrue */
export function validDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || text < DATE_MIN || text > DATE_MAX) {
    return false;
  }
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

/** 日本時間の今日（YYYY-MM-DD） */
export function todayJst(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
}
