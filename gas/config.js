// 設定とシートの列。GASはファイルが分かれていても、関数や定数は全部のファイルで共有される

const APP_TITLE = "議事録・タスク自動化（デモ）";
const UNDECIDED = "未定";

const SHEETS = {
  meetings: "会議一覧",
  tasks: "タスク表",
  members: "メンバー表",
};

// 列の並び。列の位置は、ここの順番から決める（列番号を直接書かない）
const MEETING_COLUMNS = ["会議ID", "日時", "会議名", "会議の種類", "参加者", "決定事項の要約", "議事録", "登録日時", "元のファイル"];
const TASK_COLUMNS = [
  "タスクID",
  "ToDo",
  "担当者",
  "期限",
  "ステータス",
  "関連する議題",
  "元の会議",
  "会議ID",
  "自社・先方",
  "カレンダー登録（オプション）",
  "メール通知（オプション）",
  "カレンダー登録済み",
  "通知済み",
  "登録日時",
];
const MEMBER_COLUMNS = ["名前", "呼ばれ方", "メールアドレス"];
const TASK_STATUSES = ["未着手", "対応中", "完了"];

/** 列の名前 → 列番号（1から） */
function columnOf(columns, name) {
  const index = columns.indexOf(name);
  if (index === -1) throw new Error("列がありません：" + name);
  return index + 1;
}

/**
 * スクリプトプロパティ（GASの「プロジェクトの設定」で入れる値）。
 *   SHARED_SECRET：Next.jsと同じ共有シークレット
 *   DEMO_EMAIL：メンバー表のメールアドレスに入れる、本人のアドレス（架空の人に実際のメールを送らないため）
 *   SPREADSHEET_ID・FOLDER_ID：setupが作ったスプレッドシートとフォルダ（setupが書き込む）
 */
function getConfig() {
  const props = PropertiesService.getScriptProperties().getProperties();
  return {
    secret: props.SHARED_SECRET || "",
    demoEmail: props.DEMO_EMAIL || "",
    spreadsheetId: props.SPREADSHEET_ID || "",
    folderId: props.FOLDER_ID || "",
  };
}

function openSpreadsheet() {
  const config = getConfig();
  if (!config.spreadsheetId) throw new Error("setupを先に実行してください（SPREADSHEET_IDがありません）");
  return SpreadsheetApp.openById(config.spreadsheetId);
}
