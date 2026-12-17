// 登録：議事録をGoogleドキュメントに保存し、会議一覧とタスク表に書き込む。
// オプションがオンなら、担当者と期限がそろったToDoだけ、カレンダーに期限を入れ、担当者にメールを送る

const YES = "あり";
const NO = "なし";

/** YYYY-MM-DDを、日本時間のその日のDateにする（日付として正しくなければnull） */
function toDate(text) {
  const m = String(text || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getDate() === Number(m[3]) ? d : null;
}

function nowText() {
  return Utilities.formatDate(new Date(), "Asia/Tokyo", "yyyy-MM-dd HH:mm");
}

/**
 * Next.jsから届いた登録の内容を確かめる（足りない項目があれば、エラーの文を返す）
 * @returns {string[]}
 */
function validateRegister(req) {
  const errors = [];
  const m = req.meeting || {};
  ["title", "held_at", "meeting_type", "minutes_markdown"].forEach((key) => {
    if (!m[key] || typeof m[key] !== "string") errors.push("meeting." + key + "がありません");
  });
  if (!Array.isArray(req.todos)) errors.push("todosがありません");
  (req.todos || []).forEach((t, i) => {
    if (!t || !t.task) errors.push("todos[" + i + "].taskがありません");
  });
  return errors;
}

/** タスク表の1行分（TASK_COLUMNSの順） */
function taskRow(todo, index, meeting, meetingId, options, registeredAt) {
  const due = toDate(todo.due);
  const values = {
    "タスクID": meetingId + "-" + String(index + 1).padStart(2, "0"),
    "ToDo": todo.task,
    "担当者": todo.assignee || UNDECIDED,
    "期限": due || UNDECIDED,
    "ステータス": TASK_STATUSES[0],
    "関連する議題": todo.topic || "",
    "元の会議": meeting.held_at.slice(0, 10) + " " + meeting.title,
    "会議ID": meetingId,
    "自社・先方": todo.owner_side === "先方" ? "先方" : "自社",
    "カレンダー登録（オプション）": options.calendar ? YES : NO,
    "メール通知（オプション）": options.email ? YES : NO,
    "カレンダー登録済み": "",
    "通知済み": "",
    "登録日時": registeredAt,
  };
  return TASK_COLUMNS.map((name) => values[name]);
}

function registerMeeting(req) {
  const errors = validateRegister(req);
  if (errors.length) return { ok: false, error: errors.join("、") };

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const config = getConfig();
    const ss = openSpreadsheet();
    const meeting = req.meeting;
    const options = { calendar: !!(req.options && req.options.calendar), email: !!(req.options && req.options.email) };
    const registeredAt = nowText();
    const meetingId = "M-" + Utilities.formatDate(new Date(), "Asia/Tokyo", "yyMMdd-HHmmss");

    // 議事録のドキュメント（ファイル名は「日付 会議名」）
    const doc = DocumentApp.create(meeting.held_at.slice(0, 10) + " " + meeting.title);
    writeMarkdown(doc.getBody(), meeting.minutes_markdown);
    // 新しいドキュメントの先頭には空の段落が1つあるので消す
    const body = doc.getBody();
    if (body.getNumChildren() > 1 && body.getChild(0).asText().getText() === "") body.removeChild(body.getChild(0));
    doc.saveAndClose();
    DriveApp.getFileById(doc.getId()).moveTo(DriveApp.getFolderById(config.folderId));

    // 会議一覧
    const meetings = ss.getSheetByName(SHEETS.meetings);
    const meetingValues = {
      "会議ID": meetingId,
      "日時": meeting.held_at,
      "会議名": meeting.title,
      "会議の種類": meeting.meeting_type,
      "参加者": (meeting.participants || []).join("、"),
      "決定事項の要約": meeting.decisions_summary || "",
      "議事録": doc.getUrl(),
      "登録日時": registeredAt,
      "元のファイル": meeting.source_file || "",
    };
    // 日時は文字のまま入れる（スプレッドシートが日時に変えて、形が変わらないように）
    meetings.appendRow(MEETING_COLUMNS.map((name) => (name === "日時" ? "'" + meetingValues[name] : meetingValues[name])));

    // タスク表
    const tasks = ss.getSheetByName(SHEETS.tasks);
    const rows = req.todos.map((t, i) => taskRow(t, i, meeting, meetingId, options, registeredAt));
    let calendared = 0;
    let notified = 0;
    if (rows.length) {
      const start = tasks.getLastRow() + 1;
      tasks.getRange(start, 1, rows.length, TASK_COLUMNS.length).setValues(rows);
      const emails = memberEmails(ss);
      for (let r = start; r < start + rows.length; r++) {
        const done = processTaskRow(tasks, r, emails, ss);
        if (done.calendar) calendared++;
        if (done.email) notified++;
      }
    }

    return {
      ok: true,
      meetingId: meetingId,
      docUrl: doc.getUrl(),
      spreadsheetUrl: ss.getUrl() + "#gid=" + tasks.getSheetId(),
      tasks: rows.length,
      calendared: calendared,
      notified: notified,
    };
  } finally {
    lock.releaseLock();
  }
}

/** 会議一覧（新しい順、最大100件）。Next.jsの履歴の画面で使う */
function listMeetings() {
  const ss = openSpreadsheet();
  const sheet = ss.getSheetByName(SHEETS.meetings);
  // 画面の「これまでの議事録」から、スプレッドシートをいつでも開けるようにURLも返す
  const spreadsheetUrl = ss.getUrl();
  const last = sheet.getLastRow();
  if (last < 2) return { ok: true, meetings: [], spreadsheetUrl: spreadsheetUrl };
  const values = sheet.getRange(2, 1, last - 1, MEETING_COLUMNS.length).getValues();
  const text = (v) => (v instanceof Date ? Utilities.formatDate(v, "Asia/Tokyo", "yyyy-MM-dd HH:mm") : String(v));
  const meetings = values
    .map((row) => {
      const get = (name) => text(row[columnOf(MEETING_COLUMNS, name) - 1]);
      return {
        id: get("会議ID"),
        heldAt: get("日時"),
        title: get("会議名"),
        meetingType: get("会議の種類"),
        participants: get("参加者"),
        decisionsSummary: get("決定事項の要約"),
        docUrl: get("議事録"),
        registeredAt: get("登録日時"),
      };
    })
    .reverse()
    .slice(0, 100);
  return { ok: true, meetings: meetings, spreadsheetUrl: spreadsheetUrl };
}

/** メンバー表（名前と呼ばれ方）。メールアドレスは返さない */
function listMembers() {
  const sheet = openSpreadsheet().getSheetByName(SHEETS.members);
  const last = sheet.getLastRow();
  if (last < 2) return { ok: true, members: [] };
  const members = sheet
    .getRange(2, 1, last - 1, 2)
    .getValues()
    .filter((row) => String(row[0]).trim())
    .map((row) => ({ name: String(row[0]).trim(), call: String(row[1]).trim() }));
  return { ok: true, members: members };
}
