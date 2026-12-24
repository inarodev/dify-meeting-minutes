// 1行に1つのJSON（NDJSON）を読む。届く単位は行の途中で切れることがあるので、改行までためてから読む。
// 中身は使う側でZodで確かめる
export async function* readNdjson(
  stream: ReadableStream<Uint8Array>,
): AsyncGenerator<unknown> {
  const decoder = new TextDecoder();
  const reader = stream.getReader();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (value) buffer += decoder.decode(value, { stream: true });
    let at: number;
    while ((at = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, at).trim();
      buffer = buffer.slice(at + 1);
      if (line) yield JSON.parse(line);
    }
    if (done) break;
  }
  buffer += decoder.decode();
  if (buffer.trim()) yield JSON.parse(buffer);
}
