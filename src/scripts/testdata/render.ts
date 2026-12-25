// 台本（testdata/scenarios/*.json）から、会議の音声と文字起こしのファイルを作る（macOS専用）。
// 実行：npm run testdata:render（全部）／npm run testdata:render -- 00-probe（指定したものだけ）
// 書き出し先：testdata/out/<シナリオのID>/
//   audio.wav・audio.mp3・audio.m4a：sayで話者ごとに声を変えて読み上げ、つないだもの
//   transcript.txt・transcript.md・zoom.vtt・teams.vtt・transcript.docx・transcript.pdf：文字起こしの各形式
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import ffmpegPath from "ffmpeg-static";
import { toHtml, toMarkdown, toTxt, toVtt } from "@/scripts/testdata/formats";
import {
  checkScenario,
  loadPeople,
  loadScenario,
  OUT_DIR,
  peopleByCall,
  type Scenario,
  scenarioIds,
} from "@/scripts/testdata/scenario";
import {
  concat,
  durationMs,
  gain,
  readWav,
  seededRandom,
  silence,
  writeWav,
} from "@/scripts/testdata/wav";
import type { Pcm, Timed } from "@/types/testdata";

const SAMPLE_RATE = 22050;
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
// 雑音ありのとき、話者ごとの音量（マイクからの距離の違い）
const NOISY_GAINS = [1, 0.55, 0.8, 0.65];

function ffmpeg(args: string[]) {
  if (!ffmpegPath)
    throw new Error(
      "ffmpeg-staticのffmpegが見つかりません（npm installをやり直す）",
    );
  execFileSync(ffmpegPath, [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    ...args,
  ]);
}

/** 1行をsayで読み上げる。文字はファイルで渡す（先頭が「-」の文などをオプションと取り違えないため） */
function say(text: string, voice: string, work: string): Pcm {
  const textFile = join(work, "line.txt");
  const wavFile = join(work, "line.wav");
  writeFileSync(textFile, text);
  execFileSync("say", [
    "-v",
    voice,
    "--file-format=WAVE",
    `--data-format=LEI16@${SAMPLE_RATE}`,
    "-o",
    wavFile,
    "-f",
    textFile,
  ]);
  return readWav(readFileSync(wavFile));
}

/** 台本を読み上げて1本の音声にし、行ごとの時刻を返す */
function synthesize(s: Scenario, work: string): { pcm: Pcm; timed: Timed[] } {
  const people = peopleByCall(loadPeople());
  const random = seededRandom(s.id);
  const parts: Int16Array[] = [silence(SAMPLE_RATE, 600)];
  const timed: Timed[] = [];
  let at = 600;
  s.lines.forEach((line, i) => {
    const person = people.get(line.speaker);
    if (!person) throw new Error(`知らない話者です：${line.speaker}`);
    if (i > 0) {
      // 話者が変わるときは間を空ける。同じ人が続けるときは短く
      const gap =
        line.speaker === s.lines[i - 1].speaker
          ? 150
          : 250 + Math.round(random() * 400);
      parts.push(silence(SAMPLE_RATE, gap));
      at += gap;
    }
    let voice = say(line.text, person.voice, work).samples;
    if (s.noise)
      voice = gain(
        voice,
        NOISY_GAINS[s.speakers.indexOf(line.speaker) % NOISY_GAINS.length],
      );
    const ms = durationMs(voice, SAMPLE_RATE);
    timed.push({
      speaker: line.speaker,
      name: person.name,
      text: line.text,
      startMs: at,
      endMs: at + ms,
    });
    parts.push(voice);
    at += ms;
  });
  parts.push(silence(SAMPLE_RATE, 800));
  return { pcm: { sampleRate: SAMPLE_RATE, samples: concat(parts) }, timed };
}

function render(id: string) {
  const s = loadScenario(id);
  const people = loadPeople();
  const problems = checkScenario(s, people);
  if (problems.length)
    throw new Error(`${id}の台本に問題があります\n- ${problems.join("\n- ")}`);

  const dir = join(OUT_DIR, id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), "meeting-render-"));
  try {
    // 音声
    const { pcm, timed } = synthesize(s, work);
    const clean = join(work, "clean.wav");
    writeFileSync(clean, writeWav(pcm));
    const wav = join(dir, "audio.wav");
    if (s.noise) {
      // ピンクノイズ（空調やざわつき）と、低いハム音を混ぜる
      const seconds = (pcm.samples.length / SAMPLE_RATE).toFixed(2);
      ffmpeg([
        "-i",
        clean,
        "-filter_complex",
        `anoisesrc=color=pink:amplitude=0.06:sample_rate=${SAMPLE_RATE}:duration=${seconds}[n];` +
          `sine=frequency=60:sample_rate=${SAMPLE_RATE}:duration=${seconds},volume=0.03[h];` +
          "[0:a][n][h]amix=inputs=3:duration=first:normalize=0[out]",
        "-map",
        "[out]",
        "-ac",
        "1",
        wav,
      ]);
    } else {
      writeFileSync(wav, readFileSync(clean));
    }
    ffmpeg([
      "-i",
      wav,
      "-ac",
      "1",
      "-c:a",
      "libmp3lame",
      "-b:a",
      "64k",
      join(dir, "audio.mp3"),
    ]);
    ffmpeg([
      "-i",
      wav,
      "-ac",
      "1",
      "-c:a",
      "aac",
      "-b:a",
      "64k",
      join(dir, "audio.m4a"),
    ]);

    // 文字起こしの各形式
    writeFileSync(join(dir, "transcript.txt"), toTxt(s, people));
    writeFileSync(join(dir, "transcript.md"), toMarkdown(s, people));
    writeFileSync(join(dir, "zoom.vtt"), toVtt(timed, "zoom"));
    writeFileSync(join(dir, "teams.vtt"), toVtt(timed, "teams"));
    const html = join(work, "transcript.html");
    writeFileSync(html, toHtml(s, people));
    execFileSync("textutil", [
      "-convert",
      "docx",
      "-output",
      join(dir, "transcript.docx"),
      html,
    ]);
    execFileSync(
      CHROME,
      [
        "--headless",
        "--disable-gpu",
        "--no-pdf-header-footer",
        `--user-data-dir=${join(work, "chrome")}`,
        `--print-to-pdf=${join(dir, "transcript.pdf")}`,
        pathToFileURL(html).href,
      ],
      { stdio: "ignore" },
    );

    const seconds = Math.round(pcm.samples.length / SAMPLE_RATE);
    console.log(
      `${id}：${s.lines.length}行、${Math.floor(seconds / 60)}分${seconds % 60}秒${s.noise ? "（雑音あり）" : ""}`,
    );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const ids = process.argv.slice(2);
for (const id of ids.length ? ids : scenarioIds()) render(id);
