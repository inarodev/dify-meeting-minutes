// Difyのコードノード「議事録をまとめる」（JavaScript）
// 議事録のLLMとToDoのLLMの答えを整え、1つの議事録（Markdown）と、画面・GASで使う項目にする。
//   - 担当者は、メンバー表の呼ばれ方（「石川」「石川さん」）をフルネームにそろえる。決まっていなければ「未定」
//   - 期限はYYYY-MM-DDの形だけを使い、それ以外は「未定」
//   - 担当者・期限が未定のToDoと、あいまいなまま終わった話題を「確認が必要な事項」に載せる
// 画面で担当者・期限を直したあとは、Next.jsが同じ形で議事録を作り直す（src/lib/minutes.ts）

const UNDECIDED = "未定";
const MAX_TODOS = 30; // Difyのコードノードが返せる配列の長さの上限（30）
const NOT_DECIDED_WORDS = ["", "未定", "不明", "なし", "未設定", "担当者未定", "期限未定", "tbd", "-"];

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

const compact = (s) => String(s || "").replace(/\s/g, "");

/** 担当者をメンバー表のフルネームにそろえる。メンバー表にいない人（先方など）は、敬称を外してそのまま */
function normalizeAssignee(raw, members) {
  const cleaned = String(raw || "")
    .trim()
    .replace(/(さん|様|さま|くん|君|氏)$/, "")
    .trim();
  if (NOT_DECIDED_WORDS.indexOf(cleaned.toLowerCase()) !== -1) return UNDECIDED;
  const key = compact(cleaned);
  for (const m of members) {
    if (compact(m.name) === key || compact(m.call) === key) return m.name;
  }
  return cleaned;
}

function normalizeDue(raw) {
  const text = String(raw || "").trim();
  const m = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return UNDECIDED;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCDate() === Number(m[3]) ? text : UNDECIDED;
}

function strings(value) {
  return (Array.isArray(value) ? value : [])
    .map((v) => String(v || "").trim())
    .filter(Boolean);
}

/** 表のセル。改行と「|」は表を崩すので置き換える */
function cell(text) {
  return String(text || "").replace(/\r?\n/g, " ").replace(/\|/g, "／");
}

function todoTable(todos) {
  if (!todos.length) return "なし";
  return ["| ToDo | 担当者 | 期限 | 関連する議題 |", "| --- | --- | --- | --- |"]
    .concat(todos.map((t) => "| " + [t.task, t.assignee, t.due, t.topic].map(cell).join(" | ") + " |"))
    .join("\n");
}

// minutes_result・todo_result：議事録とToDoのLLMの答え（structured_output）、chosen_type：選んだ会議の種類
function main({ minutes_result, todo_result, chosen_type, reference_date, members }) {
  const ref = String(reference_date || "");
  const m = minutes_result && typeof minutes_result === "object" ? minutes_result : {};
  const t = todo_result && typeof todo_result === "object" ? todo_result : {};
  const list = parseMembers(members);
  const type = String(chosen_type || "その他");

  const items = (Array.isArray(t.todos) ? t.todos : [])
    .filter((x) => x && String(x.task || "").trim())
    .slice(0, MAX_TODOS)
    .map((x) => ({
      task: String(x.task).trim(),
      assignee: normalizeAssignee(x.assignee, list),
      due: normalizeDue(x.due),
      due_text: String(x.due_text || "").trim(),
      topic: String(x.topic || "").trim(),
      owner_side: x.owner_side === "先方" ? "先方" : "自社",
    }));

  const heldAt = String(m.held_at || "").trim();
  const heldAtOk = /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/.test(heldAt);
  const title = String(m.title || "").trim() || type + "（" + ref + "）";
  const participants = strings(m.participants).map((p) => normalizeAssignee(p, list));
  const decisions = strings(m.decisions);
  const unresolved = strings(m.unresolved);
  const body = String(m.body || "").trim();

  // 確認が必要な事項
  const review = [];
  items.forEach((x) => {
    if (x.assignee === UNDECIDED) review.push("担当者が決まっていない：" + x.task);
    if (x.due === UNDECIDED) review.push("期限が決まっていない：" + x.task + "（担当：" + x.assignee + "）");
  });
  unresolved.forEach((u) => review.push("結論が出ていない：" + u));

  const todoSection =
    type === "お客さんとの打ち合わせ"
      ? [
          "## 宿題",
          "",
          "### 自社側",
          "",
          todoTable(items.filter((x) => x.owner_side === "自社")),
          "",
          "### 先方側",
          "",
          todoTable(items.filter((x) => x.owner_side === "先方")),
        ]
      : ["## ToDo", "", todoTable(items)];

  const markdown = [
    "# " + title,
    "",
    "- 日時：" + (heldAtOk ? heldAt : ref + "（記録に日時がないため、登録した日）"),
    "- 会議の種類：" + type,
    "- 参加者：" + (participants.length ? participants.join("、") : "不明"),
    "",
    body,
    "",
  ]
    .concat(todoSection)
    .concat(["", "## 確認が必要な事項", "", review.length ? review.map((r) => "- " + r).join("\n") : "なし", ""])
    .join("\n");

  return {
    status: "ok",
    minutes_markdown: markdown,
    title: title,
    held_at: heldAtOk ? heldAt : ref,
    meeting_type: type,
    participants: participants,
    decisions: decisions,
    decisions_summary: decisions.length ? decisions.join("／") : "決定事項なし",
    unresolved: unresolved,
    body: body,
    todos: items,
    needs_review: review,
  };
}
