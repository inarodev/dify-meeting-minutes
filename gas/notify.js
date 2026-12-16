// カレンダーへの期限の登録と、担当者へのメール。登録のときと、タスク表を直したとき（edit.js）に使う。
// 二重に送らないよう、「カレンダー登録済み」「通知済み」の列に日時を入れ、入っていれば何もしない

/** メンバー表の名前 → メールアドレス */
function memberEmails(ss) {
  const sheet = ss.getSheetByName(SHEETS.members);
  const map = {};
  if (sheet.getLastRow() < 2) return map;
  sheet
    .getRange(2, 1, sheet.getLastRow() - 1, MEMBER_COLUMNS.length)
    .getValues()
    .forEach((row) => {
      const name = String(row[0]).trim();
      const email = String(row[2]).trim();
      if (name && email) map[name] = email;
    });
  return map;
}

/**
 * タスク表の1行から、カレンダー登録とメールが必要かを決める（Node.jsでテストできるよう、シートを触らない）
 * @param {Object<string, *>} task 列の名前 → 値
 * @param {Object<string, string>} emails メンバー表の名前 → メールアドレス
 */
function decideTaskActions(task, emails) {
  const email = emails[String(task["担当者"]).trim()] || "";
  // シートの日付のセルはDateで届く（instanceofは実行環境をまたぐと効かないので、型の名前で見分ける）
  const isDate = Object.prototype.toString.call(task["期限"]) === "[object Date]";
  const due = isDate ? task["期限"] : toDate(String(task["期限"]).trim());
  // 担当者がメンバー表にいて（「未定」や先方の人でない）、期限が日付で、完了していないときだけ
  const ready = !!email && !!due && task["ステータス"] !== "完了";
  return {
    email: email,
    due: due,
    calendar: ready && task["カレンダー登録（オプション）"] === YES && !task["カレンダー登録済み"],
    mail: ready && task["メール通知（オプション）"] === YES && !task["通知済み"],
  };
}

/** タスク表の1行を見て、必要ならカレンダーに入れ、メールを送り、済みの印を付ける */
function processTaskRow(sheet, row, emails, ss) {
  const values = sheet.getRange(row, 1, 1, TASK_COLUMNS.length).getValues()[0];
  const task = {};
  TASK_COLUMNS.forEach((name, i) => (task[name] = values[i]));
  const action = decideTaskActions(task, emails);
  const result = { calendar: false, email: false };
  if (!action.calendar && !action.mail) return result;

  const dueText = Utilities.formatDate(action.due, "Asia/Tokyo", "yyyy-MM-dd");
  const docUrl = meetingDocUrl(ss, task["会議ID"]);
  const lines = [
    "ToDo：" + task["ToDo"],
    "担当者：" + task["担当者"],
    "期限：" + dueText,
    "関連する議題：" + (task["関連する議題"] || "-"),
    "元の会議：" + task["元の会議"],
    "議事録：" + (docUrl || "-"),
    "タスク表：" + ss.getUrl() + "#gid=" + sheet.getSheetId(),
  ];

  if (action.calendar) {
    CalendarApp.getDefaultCalendar().createAllDayEvent("【期限】" + task["ToDo"] + "（" + task["担当者"] + "）", action.due, {
      description: lines.join("\n"),
    });
    sheet.getRange(row, columnOf(TASK_COLUMNS, "カレンダー登録済み")).setValue(nowText());
    result.calendar = true;
  }
  if (action.mail) {
    MailApp.sendEmail({
      to: action.email,
      subject: "【ToDo】" + task["ToDo"] + "（期限：" + dueText + "）",
      body: [
        task["担当者"] + "さん",
        "",
        "会議「" + task["元の会議"] + "」で、次のToDoの担当になりました。",
        "",
        ...lines,
        "",
        "※" + APP_TITLE + "から自動で送っています。",
      ].join("\n"),
    });
    sheet.getRange(row, columnOf(TASK_COLUMNS, "通知済み")).setValue(nowText());
    result.email = true;
  }
  return result;
}

/** 会議IDから、議事録のドキュメントのURLを探す */
function meetingDocUrl(ss, meetingId) {
  const sheet = ss.getSheetByName(SHEETS.meetings);
  if (sheet.getLastRow() < 2) return "";
  const ids = sheet.getRange(2, columnOf(MEETING_COLUMNS, "会議ID"), sheet.getLastRow() - 1, 1).getValues();
  const index = ids.findIndex((row) => row[0] === meetingId);
  return index === -1 ? "" : String(sheet.getRange(index + 2, columnOf(MEETING_COLUMNS, "議事録")).getValue());
}
