// WAV（16ビットのPCM、モノラル）の読み書きと、つなぎ合わせ。macOSのsayが書き出す音声をつなぐのに使う
export type Pcm = { sampleRate: number; samples: Int16Array };

/** WAVのファイルを読む。チャンク（fmt・data以外にFLLRなどが入ることがある）を順に探す */
export function readWav(buf: Buffer): Pcm {
  if (
    buf.toString("ascii", 0, 4) !== "RIFF" ||
    buf.toString("ascii", 8, 12) !== "WAVE"
  ) {
    throw new Error("WAVのファイルではありません");
  }
  let offset = 12;
  let sampleRate = 0;
  let channels = 0;
  let bits = 0;
  while (offset + 8 <= buf.length) {
    const id = buf.toString("ascii", offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === "fmt ") {
      const format = buf.readUInt16LE(body);
      channels = buf.readUInt16LE(body + 2);
      sampleRate = buf.readUInt32LE(body + 4);
      bits = buf.readUInt16LE(body + 14);
      if (format !== 1 || bits !== 16)
        throw new Error(
          `16ビットのPCMだけ読めます（format ${format}, ${bits}ビット）`,
        );
    } else if (id === "data") {
      if (!sampleRate) throw new Error("fmtチャンクがdataより後にあります");
      const frames = Math.floor(
        Math.min(size, buf.length - body) / 2 / channels,
      );
      const samples = new Int16Array(frames);
      // ステレオなら左右の平均にする
      for (let i = 0; i < frames; i++) {
        let sum = 0;
        for (let c = 0; c < channels; c++)
          sum += buf.readInt16LE(body + (i * channels + c) * 2);
        samples[i] = Math.round(sum / channels);
      }
      return { sampleRate, samples };
    }
    offset = body + size + (size % 2); // チャンクの長さが奇数なら1バイトの詰め物がある
  }
  throw new Error("dataチャンクが見つかりません");
}

export function writeWav({ sampleRate, samples }: Pcm): Buffer {
  const dataSize = samples.length * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // モノラル
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(dataSize, 40);
  Buffer.from(samples.buffer, samples.byteOffset, dataSize).copy(buf, 44);
  return buf;
}

export const silence = (sampleRate: number, ms: number) =>
  new Int16Array(Math.round((sampleRate * ms) / 1000));

export const durationMs = (samples: Int16Array, sampleRate: number) =>
  Math.round((samples.length * 1000) / sampleRate);

/** 音量を変える（はみ出した値は上限・下限で止める） */
export function gain(samples: Int16Array, factor: number): Int16Array {
  return samples.map((s) =>
    Math.max(-32768, Math.min(32767, Math.round(s * factor))),
  );
}

export function concat(parts: Int16Array[]): Int16Array {
  const out = new Int16Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** 同じ種（シナリオのIDなど）からは毎回同じ並びになる乱数（0以上1未満） */
export function seededRandom(seed: string): () => number {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
