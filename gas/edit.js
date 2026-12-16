// タスク表の編集を検知する（setupが登録するインストール型のトリガーから呼ばれる）。
// 会議では担当者が決まらなかったToDoも、あとで担当者と期限を入れれば、登録時のオプションに従って
// カレンダー登録とメールを行う

function onTaskEdit(e) {
  const range = e.range;
  const sheet = range.getSheet();
  if (sheet.getName() !== SHEETS.tasks) return;

  // 担当者・期限・ステータスの列を直したときだけ見る
  const watched = ["担当者", "期限", "ステータス"].map((name) => columnOf(TASK_COLUMNS, name));
  const first = range.getColumn();
  const last = range.getLastColumn();
  if (!watched.some((c) => c >= first && c <= last)) return;

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = sheet.getParent();
    const emails = memberEmails(ss);
    for (let row = Math.max(range.getRow(), 2); row <= range.getLastRow(); row++) {
      processTaskRow(sheet, row, emails, ss);
    }
  } finally {
    lock.releaseLock();
  }
}
