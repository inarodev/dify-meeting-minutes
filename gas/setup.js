// 最初に1回、GASのエディタで実行する関数（setup）。
// Googleドライブにフォルダとスプレッドシート（会議一覧・タスク表・メンバー表）を作り、
// タスク表の編集を検知するトリガーを登録する。実行すると、Googleの承認画面が出るので許可する。
// もう一度実行しても、作り直さずに足りないものだけ作る

function setup() {
  const props = PropertiesService.getScriptProperties();
  const config = getConfig();
  if (!config.secret) throw new Error("スクリプトプロパティにSHARED_SECRETを入れてから実行してください");
  if (!config.demoEmail) throw new Error("スクリプトプロパティにDEMO_EMAIL（本人のメールアドレス）を入れてから実行してください");

  // フォルダ
  let folder = config.folderId ? DriveApp.getFolderById(config.folderId) : null;
  if (!folder) {
    folder = DriveApp.createFolder(APP_TITLE);
    props.setProperty("FOLDER_ID", folder.getId());
  }

  // スプレッドシート
  let ss = config.spreadsheetId ? SpreadsheetApp.openById(config.spreadsheetId) : null;
  if (!ss) {
    ss = SpreadsheetApp.create(APP_TITLE);
    DriveApp.getFileById(ss.getId()).moveTo(folder);
    props.setProperty("SPREADSHEET_ID", ss.getId());
  }

  const meetings = prepareSheet(ss, SHEETS.meetings, MEETING_COLUMNS);
  const tasks = prepareSheet(ss, SHEETS.tasks, TASK_COLUMNS);
  const members = prepareSheet(ss, SHEETS.members, MEMBER_COLUMNS);
  // 最初からある「シート1」は使わないので消す
  ss.getSheets().forEach((sheet) => {
    if (Object.values(SHEETS).indexOf(sheet.getName()) === -1 && ss.getSheets().length > 1) ss.deleteSheet(sheet);
  });

  fillMembers(members, config.demoEmail);
  formatTasks(tasks, members);
  meetings.setColumnWidth(columnOf(MEETING_COLUMNS, "決定事項の要約"), 360);
  installEditTrigger(ss);

  Logger.log("スプレッドシート：" + ss.getUrl());
  Logger.log("フォルダ：" + folder.getUrl());
}

/** シートがなければ作り、1行目に見出しを入れて固定する */
function prepareSheet(ss, name, columns) {
  const sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  sheet.getRange(1, 1, 1, columns.length).setValues([columns]).setFontWeight("bold").setBackground("#eef2f6");
  sheet.setFrozenRows(1);
  return sheet;
}

/** メンバー表に、架空のメンバーを入れる。メールアドレスはすべて本人のもの（DEMO_EMAIL） */
function fillMembers(sheet, demoEmail) {
  if (sheet.getLastRow() > 1) return; // すでに入っていれば、手で直した内容を残す
  const rows = MEMBERS.map((m) => [m.name, m.call, demoEmail]);
  sheet.getRange(2, 1, rows.length, MEMBER_COLUMNS.length).setValues(rows);
}

/** タスク表：担当者・ステータスの選択肢、期限の日付、未定の行の色 */
function formatTasks(tasks, members) {
  const max = tasks.getMaxRows() - 1;
  const col = (name) => columnOf(TASK_COLUMNS, name);

  // 担当者：メンバー表から選ぶ。「未定」や先方の名前も入れられるよう、一覧にない値も受け付ける
  const memberNames = members.getRange(2, 1, Math.max(members.getMaxRows() - 1, 1), 1);
  tasks
    .getRange(2, col("担当者"), max, 1)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(memberNames, true).setAllowInvalid(true).build());
  tasks
    .getRange(2, col("ステータス"), max, 1)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(TASK_STATUSES, true).build());
  // 期限：日付を選べるようにする。「未定」も入れられるよう、日付でない値も受け付ける
  tasks
    .getRange(2, col("期限"), max, 1)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(true).build())
    .setNumberFormat("yyyy-mm-dd");

  // 担当者か期限が「未定」の行に色を付ける
  const letter = (name) => String.fromCharCode(64 + col(name));
  const formula = '=OR($' + letter("担当者") + '2="' + UNDECIDED + '",$' + letter("期限") + '2="' + UNDECIDED + '")';
  const rule = SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied(formula)
    .setBackground("#fdecc8")
    .setRanges([tasks.getRange(2, 1, max, TASK_COLUMNS.length)])
    .build();
  tasks.setConditionalFormatRules([rule]);
  tasks.setColumnWidth(col("ToDo"), 320);
}

/** タスク表の編集を検知するトリガー。メールやカレンダーを使うので、インストール型のトリガーにする */
function installEditTrigger(ss) {
  const exists = ScriptApp.getProjectTriggers().some((t) => t.getHandlerFunction() === "onTaskEdit");
  if (!exists) ScriptApp.newTrigger("onTaskEdit").forSpreadsheet(ss).onEdit().create();
}
