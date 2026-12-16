// Difyのコードノード「話者名をそろえる」（JavaScript）
// 書き起こしの「話者A：」のような記号を、LLMが判断した名前（話者名を判断する）に置き換える。
// LLMは根拠なしに名前を当てはめることがあるので、根拠の発言をここで確かめ、確かめられた名前だけを使う。
//   名乗り：根拠の発言がその話者自身のもので、名前のあとに「さん」などが付いていない（「SAMPLE CREATIVEの遠藤です」）
//   呼びかけ：根拠の発言に「名前さん」があり、その次の行をその話者が話している（「石川さん、どうですか」→次に答えた人）
// 確かめられなければ記号のまま残す（間違った名前より、記号のほうが害が少ないため）。
// 文章そのものはLLMに書き直させず、行の先頭の記号だけを置き換える（発言の中身を変えないため）

const LINE = /^\s*([^：:\s]{1,12})\s*[：:]\s?(.*)$/;
const HONORIFIC = /^(さん|様|さま|くん|君|氏|部長|課長|マネージャー)/;

// 照らし合わせるときは、空白・句読点・かぎかっこの違いを無視する（LLMの引用は一字一句そろわないことがあるため）
const compact = (s) => String(s || "").replace(/[\s、。，．,.！？!?「」『』（）()…・]/g, "");

/** 書き起こしを[話者の記号, 発言]の行に分ける（「記号：」で始まらない行は話者なし） */
function parseLines(text) {
  return String(text || "")
    .split("\n")
    .map((line) => {
      const m = line.match(LINE);
      return m ? { speaker: m[1], body: m[2], raw: line } : { speaker: "", body: line, raw: line };
    });
}

/** 文の中に、敬称の付かない形で名前があるか（名乗り） */
function namesSelf(body, name) {
  const text = compact(body);
  let at = text.indexOf(name);
  while (at !== -1) {
    if (!HONORIFIC.test(text.slice(at + name.length))) return true;
    at = text.indexOf(name, at + 1);
  }
  return false;
}

/** その記号の話者を、その名前だと確かめられるか */
function verified(lines, label, name, evidence) {
  const quote = compact(evidence);
  if (!quote || quote.indexOf(compact(name)) === -1) return false;
  for (let i = 0; i < lines.length; i++) {
    if (compact(lines[i].body).indexOf(quote) === -1) continue;
    // 名乗り：その話者自身の発言
    if (lines[i].speaker === label && namesSelf(quote, compact(name))) return true;
    // 呼びかけ：「名前さん」と呼ばれた次の行を、その話者が話している
    const next = lines.slice(i + 1).find((l) => l.speaker);
    if (lines[i].speaker !== label && next && next.speaker === label && quote.indexOf(compact(name) + "さん") !== -1) return true;
  }
  return false;
}

// raw_text：書き起こし、speakers：[{label: "話者A", name: "遠藤", evidence: "…"}]（LLMの答えのstructured_output.speakers）
function main({ raw_text, speakers }) {
  const lines = parseLines(raw_text);
  const map = {};
  const rejected = [];
  (Array.isArray(speakers) ? speakers : []).forEach((s) => {
    const label = String((s && s.label) || "").trim();
    const name = String((s && s.name) || "").trim();
    if (!label || !name) return;
    if (verified(lines, label, name, s.evidence)) map[label] = name;
    else rejected.push(label + "=" + name);
  });
  let replaced = 0;
  const text = lines
    .map((l) => {
      if (!l.speaker || !Object.prototype.hasOwnProperty.call(map, l.speaker)) return l.raw;
      replaced++;
      return map[l.speaker] + "：" + l.body;
    })
    .join("\n");
  return { text: text, replaced_lines: replaced, rejected: rejected.join("、") };
}
