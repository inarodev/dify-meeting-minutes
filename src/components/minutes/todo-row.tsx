import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { Stamp } from "@/components/minutes/stamp";
import { TextField } from "@/components/ui/text-field";
import { DATE_MAX, DATE_MIN } from "@/lib/dates";
import { isUndecided } from "@/lib/minutes";
import { cn } from "@/lib/utils";
import { ownerSideSchema, type Todo, UNDECIDED } from "@/schemas/minutes";

type Props = {
  todo: Todo;
  index: number;
  assignees: string[];
  clientMeeting: boolean;
  errors: { task?: string; due?: string };
  onChange: (todo: Todo) => void;
  onRemove: () => void;
};

/** ToDoの1行。担当者・期限が未定なら朱の印を付ける */
export function TodoRow({
  todo,
  index,
  assignees,
  clientMeeting,
  errors,
  onChange,
  onRemove,
}: Props) {
  const n = index + 1;
  // 読み上げでは、どのToDoの欄かがわかるように番号を足す
  const prefix = <span className="sr-only">ToDo {n}の</span>;

  return (
    <li
      className={cn(
        "rounded-md border p-3",
        isUndecided(todo)
          ? "border-warning bg-warning-muted/50"
          : "border-border bg-card",
      )}
    >
      <div className="flex items-start gap-2">
        <span className="w-6 shrink-0 pt-1.5 text-sm text-muted-foreground tabular-nums">
          {n}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <TextField
            label={`ToDo ${n}の内容`}
            labelHidden
            value={todo.task}
            onChange={(e) => onChange({ ...todo, task: e.target.value })}
            error={errors.task}
          />
          <div className="flex flex-wrap items-start gap-x-5 gap-y-2 text-sm">
            <SelectField
              inline
              label={<>{prefix}担当者</>}
              options={assignees}
              value={todo.assignee}
              onChange={(e) => onChange({ ...todo, assignee: e.target.value })}
              after={todo.assignee === UNDECIDED && <Stamp>担当者未定</Stamp>}
            />
            <TextField
              inline
              label={<>{prefix}期限</>}
              type="date"
              min={DATE_MIN}
              max={DATE_MAX}
              className="tabular-nums"
              value={todo.due === UNDECIDED ? "" : todo.due}
              onChange={(e) =>
                onChange({ ...todo, due: e.target.value || UNDECIDED })
              }
              error={errors.due}
              after={todo.due === UNDECIDED && <Stamp>期限未定</Stamp>}
            />
            {clientMeeting && (
              <SelectField
                inline
                label={
                  <>
                    <span className="sr-only">ToDo {n}は</span>どちらの作業
                  </>
                }
                options={ownerSideSchema.options}
                value={todo.owner_side}
                onChange={(e) => {
                  const ownerSide = ownerSideSchema.safeParse(e.target.value);
                  if (ownerSide.success) {
                    onChange({ ...todo, owner_side: ownerSide.data });
                  }
                }}
              />
            )}
          </div>
          {todo.due_text && (
            <p className="text-xs text-muted-foreground">
              会話では「{todo.due_text}」
            </p>
          )}
        </div>
        <Button
          variant="ghost"
          size="xs"
          className="shrink-0"
          onClick={onRemove}
          aria-label={`ToDo ${n}を削除`}
        >
          削除
        </Button>
      </div>
    </li>
  );
}
