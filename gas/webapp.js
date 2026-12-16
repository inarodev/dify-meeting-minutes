// ウェブアプリの入口。Next.jsのサーバーから、JSONをPOSTで受け取る。
// GASのウェブアプリはリクエストのヘッダーを読めないので、共有シークレットは本文のsecretに入れてもらう。
//   action: "register"：議事録とToDoを登録する（register.js）
//   action: "history"：会議一覧を返す
//   action: "members"：メンバー表（名前と呼ばれ方）を返す

function doPost(e) {
  let req;
  try {
    req = JSON.parse((e.postData && e.postData.contents) || "");
  } catch (_) {
    return json({ ok: false, error: "本文がJSONではありません" });
  }
  const secret = getConfig().secret;
  if (!secret || req.secret !== secret) return json({ ok: false, error: "unauthorized" });

  try {
    switch (req.action) {
      case "register":
        return json(registerMeeting(req));
      case "history":
        return json(listMeetings());
      case "members":
        return json(listMembers());
      default:
        return json({ ok: false, error: "知らないactionです：" + req.action });
    }
  } catch (error) {
    console.error(error);
    return json({ ok: false, error: String(error && error.message ? error.message : error) });
  }
}

/** ブラウザで開いたとき。中身は返さない */
function doGet() {
  return ContentService.createTextOutput(APP_TITLE + "のウェブアプリです（POSTで呼びます）");
}

function json(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
