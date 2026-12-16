// 議事録のMarkdownを、Googleドキュメントに書き込む。
// 使う書き方は、議事録に出てくるものだけ（見出し #・##・###、箇条書き -、表 |、ふつうの段落、**太字**）

/**
 * Markdownを、ドキュメントに書く部品（ブロック）に分ける。DocumentAppを使わないので、Node.jsでテストできる
 * @returns {{type: "heading", level: number, text: string} | {type: "bullet", text: string} | {type: "table", rows: string[][]} | {type: "paragraph", text: string}}[]
 */
function parseMarkdown(markdown) {
  const blocks = [];
  const lines = String(markdown || "").replace(/\r\n?/g, "\n").split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trimEnd();
    if (!line.trim()) {
      i++;
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1].length, text: heading[2].trim() });
      i++;
      continue;
    }
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    if (bullet) {
      blocks.push({ type: "bullet", text: bullet[1].trim() });
      i++;
      continue;
    }
    if (line.trim().startsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cells = lines[i].trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
        // 見出しの下の区切り行（| --- | --- |）は読み飛ばす
        if (!cells.every((c) => /^:?-{3,}:?$/.test(c))) rows.push(cells);
        i++;
      }
      blocks.push({ type: "table", rows: rows });
      continue;
    }
    blocks.push({ type: "paragraph", text: line.trim() });
    i++;
  }
  return blocks;
}

/** **太字**の印を外した文字と、太字にする範囲を返す */
function parseBold(text) {
  const ranges = [];
  let plain = "";
  const parts = String(text).split("**");
  parts.forEach((part, index) => {
    if (index % 2 === 1 && index < parts.length - 1) ranges.push([plain.length, plain.length + part.length - 1]);
    plain += part;
  });
  return { text: plain, bold: ranges };
}

/** ブロックをドキュメントの本文に書く */
function writeMarkdown(body, markdown) {
  const headings = {
    1: DocumentApp.ParagraphHeading.HEADING1,
    2: DocumentApp.ParagraphHeading.HEADING2,
    3: DocumentApp.ParagraphHeading.HEADING3,
  };
  const applyBold = (element, bold) => {
    bold.forEach((r) => {
      if (r[1] >= r[0]) element.editAsText().setBold(r[0], r[1], true);
    });
  };
  parseMarkdown(markdown).forEach((block) => {
    if (block.type === "heading") {
      body.appendParagraph(block.text).setHeading(headings[block.level]);
    } else if (block.type === "bullet") {
      const b = parseBold(block.text);
      const item = body.appendListItem(b.text).setGlyphType(DocumentApp.GlyphType.BULLET);
      applyBold(item, b.bold);
    } else if (block.type === "table") {
      const table = body.appendTable(block.rows.map((row) => row.map((c) => parseBold(c).text)));
      if (block.rows.length) {
        const header = table.getRow(0);
        for (let c = 0; c < header.getNumCells(); c++) header.getCell(c).editAsText().setBold(true);
      }
    } else {
      const b = parseBold(block.text);
      applyBold(body.appendParagraph(b.text), b.bold);
    }
  });
}
