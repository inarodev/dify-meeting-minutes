"use client";
import { useId, useMemo, useState } from "react";
import { MEETING_TYPES, type MeetingType } from "@/lib/meeting-types";
import type { Member } from "@/lib/members";
import { type MinutesDraft, renderMinutes, reviewItems } from "@/lib/minutes";
import { type Todo, UNDECIDED } from "@/lib/minutes-result";
import { DATE_MAX, DATE_MIN } from "@/lib/upload-check";
import { MarkdownView } from "@/app/markdown-view";
import type { Options } from "@/app/upload-step";

type Props = {
  draft: MinutesDraft;
  onChange: (draft: MinutesDraft) => void;
  members: Member[];
  meta: {
    fileName: string;
    seconds: number;
    meetingTypeReason?: string | null;
    transcript: string;
  };
  options: Options;
  onOptionsChange: (options: Options) => void;
  gasReady: boolean;
  registering: boolean;
  error?: string;
  onRegister: () => void;
  onDiscard: () => void;
};

const inputClass =
  "w-full rounded-md border border-line-strong bg-surface px-2 py-1.5";

function Undecided({ label }: { label: string }) {
  return <span className="stamp">{label}未定</span>;
}

/** ToDoの1行。担当者・期限が未定なら朱の印を付ける */
function TodoRow({
  todo,
  index,
  assignees,
  clientMeeting,
  onChange,
  onRemove,
}: {
  todo: Todo;
  index: number;
  assignees: string[];
  clientMeeting: boolean;
  onChange: (todo: Todo) => void;
  onRemove: () => void;
}) {
  const n = index + 1;
  const undecided = todo.assignee === UNDECIDED || todo.due === UNDECIDED;
  return (
    <li
      className={`rounded-md border p-3 ${undecided ? "border-shu bg-shu-pale/50" : "border-line bg-surface"}`}
    >
      <div className="flex items-start gap-2">
        <span className="tabular mt-1.5 w-6 shrink-0 text-sm text-ink-soft">
          {n}
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <label className="block">
            <span className="sr-only">ToDo {n}の内容</span>
            <input
              className={inputClass}
              value={todo.task}
              onChange={(e) => onChange({ ...todo, task: e.target.value })}
            />
          </label>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2">
                <span className="text-ink-soft">
                  <span className="sr-only">ToDo {n}の</span>担当者
                </span>
                <select
                  className="rounded-md border border-line-strong bg-surface px-2 py-1"
                  value={todo.assignee}
                  onChange={(e) =>
                    onChange({ ...todo, assignee: e.target.value })
                  }
                >
                  {assignees.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </label>
              {todo.assignee === UNDECIDED && <Undecided label="担当者" />}
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2">
                <span className="text-ink-soft">
                  <span className="sr-only">ToDo {n}の</span>期限
                </span>
                <input
                  type="date"
                  min={DATE_MIN}
                  max={DATE_MAX}
                  className="tabular rounded-md border border-line-strong bg-surface px-2 py-1"
                  value={todo.due === UNDECIDED ? "" : todo.due}
                  onChange={(e) =>
                    onChange({ ...todo, due: e.target.value || UNDECIDED })
                  }
                />
              </label>
              {todo.due === UNDECIDED && <Undecided label="期限" />}
            </div>
            {clientMeeting && (
              <label className="flex items-center gap-2">
                <span className="text-ink-soft">
                  <span className="sr-only">ToDo {n}は</span>どちらの作業
                </span>
                <select
                  className="rounded-md border border-line-strong bg-surface px-2 py-1"
                  value={todo.owner_side}
                  onChange={(e) =>
                    onChange({
                      ...todo,
                      owner_side: e.target.value as Todo["owner_side"],
                    })
                  }
                >
                  <option value="自社">自社</option>
                  <option value="先方">先方</option>
                </select>
              </label>
            )}
          </div>
          {todo.due_text && (
            <p className="text-xs text-ink-soft">会話では「{todo.due_text}」</p>
          )}
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="shrink-0 rounded-md px-2 py-1 text-sm text-ink-soft hover:bg-paper hover:text-ink"
          aria-label={`ToDo ${n}を削除`}
        >
          削除
        </button>
      </div>
    </li>
  );
}

export function ReviewStep(props: Props) {
  const {
    draft,
    onChange,
    members,
    meta,
    options,
    onOptionsChange,
    gasReady,
    registering,
    error,
  } = props;
  const ids = { title: useId(), heldAt: useId(), type: useId() };
  const [showTranscript, setShowTranscript] = useState(false);
  const markdown = useMemo(() => renderMinutes(draft), [draft]);
  const review = reviewItems(draft);
  const undecidedCount = draft.todos.filter(
    (t) => t.assignee === UNDECIDED || t.due === UNDECIDED,
  ).length;

  // 担当者の選択肢：メンバー表のフルネーム、議事録に出てきたメンバー表にいない人（お客さんなど）、未定
  const assignees = useMemo(() => {
    const names = members.map((m) => m.name);
    const others = [
      ...draft.todos.map((t) => t.assignee),
      ...draft.participants,
    ].filter((a) => a && a !== UNDECIDED && !names.includes(a));
    return [UNDECIDED, ...names, ...new Set(others)];
  }, [members, draft.todos, draft.participants]);

  const setTodo = (i: number, todo: Todo) =>
    onChange({
      ...draft,
      todos: draft.todos.map((t, j) => (j === i ? todo : t)),
    });

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section aria-labelledby="review-title" className="space-y-6">
        <div>
          <h1 id="review-title" className="text-2xl font-bold">
            確認して、登録します
          </h1>
          <p className="tabular mt-2 text-sm text-ink-soft">
            {meta.fileName}・{meta.seconds}秒で作成
          </p>
        </div>

        {undecidedCount > 0 ? (
          <p className="flex flex-wrap items-center gap-2 rounded-md border border-shu bg-shu-pale px-4 py-3 text-sm">
            <span className="stamp bg-surface">要確認</span>
            担当者か期限が決まっていないToDoが{undecidedCount}
            件あります。わかる範囲で決めてください（未定のまま登録して、あとでタスク表で直すこともできます）
          </p>
        ) : (
          <p className="rounded-md border border-pine bg-pine-pale px-4 py-3 text-sm">
            すべてのToDoに担当者と期限があります
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor={ids.title} className="text-sm font-bold">
              会議名
            </label>
            <input
              id={ids.title}
              className={`${inputClass} mt-1`}
              value={draft.title}
              onChange={(e) => onChange({ ...draft, title: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor={ids.heldAt} className="text-sm font-bold">
              日時
            </label>
            <input
              id={ids.heldAt}
              className={`${inputClass} tabular mt-1`}
              value={draft.held_at}
              placeholder="2026-12-07 10:00"
              onChange={(e) => onChange({ ...draft, held_at: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor={ids.type} className="text-sm font-bold">
              会議の種類
            </label>
            <select
              id={ids.type}
              className={`${inputClass} mt-1`}
              value={draft.meeting_type}
              onChange={(e) =>
                onChange({
                  ...draft,
                  meeting_type: e.target.value as MeetingType,
                })
              }
            >
              {MEETING_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          {meta.meetingTypeReason && (
            <p className="text-sm text-ink-soft sm:col-span-2">
              AIの判定の理由：{meta.meetingTypeReason}
            </p>
          )}
        </div>

        <div>
          <h2 className="font-bold">ToDo（{draft.todos.length}件）</h2>
          <ul className="mt-3 space-y-3">
            {draft.todos.map((todo, i) => (
              <TodoRow
                key={i}
                todo={todo}
                index={i}
                assignees={assignees}
                clientMeeting={draft.meeting_type === "お客さんとの打ち合わせ"}
                onChange={(t) => setTodo(i, t)}
                onRemove={() =>
                  onChange({
                    ...draft,
                    todos: draft.todos.filter((_, j) => j !== i),
                  })
                }
              />
            ))}
          </ul>
          <button
            type="button"
            className="mt-3 rounded-md border border-dashed border-line-strong px-4 py-2 text-sm hover:bg-surface"
            onClick={() =>
              onChange({
                ...draft,
                todos: [
                  ...draft.todos,
                  {
                    task: "",
                    assignee: UNDECIDED,
                    due: UNDECIDED,
                    due_text: "",
                    topic: "",
                    owner_side: "自社",
                  },
                ],
              })
            }
          >
            ＋ ToDoを追加
          </button>
        </div>

        <div className="space-y-4 rounded-lg border border-line bg-surface p-5">
          <fieldset>
            <legend className="font-bold">登録するときに</legend>
            <div className="mt-2 space-y-2">
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  className="mt-1.5 size-4 accent-pine"
                  checked={options.calendar}
                  onChange={(e) =>
                    onOptionsChange({ ...options, calendar: e.target.checked })
                  }
                />
                <span>Googleカレンダーに期限を登録する</span>
              </label>
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  className="mt-1.5 size-4 accent-pine"
                  checked={options.email}
                  onChange={(e) =>
                    onOptionsChange({ ...options, email: e.target.checked })
                  }
                />
                <span>担当者にメールで通知する</span>
              </label>
            </div>
          </fieldset>
          {error && (
            <p
              role="alert"
              className="rounded-md border border-shu bg-shu-pale px-4 py-3 text-sm text-shu-deep"
            >
              {error}
            </p>
          )}
          {!gasReady && (
            <p className="text-sm text-shu-deep">
              GASの設定が済んでいないため、まだ登録できません（docs/gas-setup.md）
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={props.onRegister}
              disabled={!gasReady || registering}
              className="rounded-md bg-pine px-6 py-3 font-bold text-white hover:bg-pine-deep disabled:cursor-not-allowed disabled:bg-line-strong"
            >
              {registering
                ? "登録しています…"
                : "Googleドキュメントとタスク表に登録する"}
            </button>
            <button
              type="button"
              onClick={props.onDiscard}
              className="rounded-md px-4 py-3 text-sm text-ink-soft hover:bg-surface hover:text-ink"
            >
              登録せずに最初に戻る
            </button>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="preview-title"
        className="lg:sticky lg:top-6 lg:self-start"
      >
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="preview-title" className="font-bold">
            Googleドキュメントに保存する議事録
          </h2>
          <span className="text-sm text-ink-soft">
            確認が必要な事項 {review.length}件
          </span>
        </div>
        {/* スクロールする枠は、キーボードでも中を動かせるようにフォーカスできるようにする */}
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="preview-title"
          className="mt-3 max-h-[calc(100dvh-8rem)] overflow-y-auto rounded-lg border border-line bg-surface p-6 shadow-sm"
        >
          <MarkdownView markdown={markdown} />
        </div>
        <div className="mt-3">
          <button
            type="button"
            className="text-sm text-pine underline underline-offset-4"
            aria-expanded={showTranscript}
            onClick={() => setShowTranscript((v) => !v)}
          >
            {showTranscript
              ? "書き起こしを閉じる"
              : "書き起こし・取り出した本文を見る"}
          </button>
          {showTranscript && (
            <pre
              tabIndex={0}
              aria-label="書き起こし・取り出した本文"
              className="mt-2 max-h-96 overflow-auto rounded-md border border-line bg-surface p-4 text-sm leading-7 whitespace-pre-wrap"
            >
              {meta.transcript}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
}
