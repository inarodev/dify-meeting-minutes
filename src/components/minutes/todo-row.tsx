import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { DATE_MAX, DATE_MIN } from "@/lib/dates";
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

/** ToDoの1件。担当者・期限が未定なら札を付ける */
export function TodoRow({
  todo,
  index,
  assignees,
  clientMeeting,
  errors,
  onChange,
  onRemove,
}: Props) {
  const title = `ToDo ${index + 1}`;

  return (
    <li>
      <Card>
        <fieldset className="flex min-w-0 flex-col gap-4 px-(--card-spacing)">
          {/* legendは枠の線に重なるので、見せるほうの見出しは別に置く */}
          <legend className="sr-only">{title}</legend>
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <p aria-hidden="true" className="text-base font-semibold">
                {title}
              </p>
              {todo.assignee === UNDECIDED && (
                <Badge variant="warning">担当者未定</Badge>
              )}
              {todo.due === UNDECIDED && (
                <Badge variant="warning">期限未定</Badge>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`${title}を削除`}
              className="text-destructive"
              onClick={onRemove}
            >
              削除
            </Button>
          </div>
          <TextField
            label="内容"
            value={todo.task}
            onChange={(e) => onChange({ ...todo, task: e.target.value })}
            error={errors.task}
          />
          {/* 2列の画面ではカードの幅が狭くなるので、画面の幅でなくカードの幅で列の数を決める */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4">
            <SelectField
              label="担当者"
              options={assignees.map((name) => ({ value: name, label: name }))}
              value={todo.assignee}
              onChange={(e) => onChange({ ...todo, assignee: e.target.value })}
            />
            <TextField
              label="期限"
              type="date"
              min={DATE_MIN}
              max={DATE_MAX}
              value={todo.due === UNDECIDED ? "" : todo.due}
              onChange={(e) =>
                onChange({ ...todo, due: e.target.value || UNDECIDED })
              }
              error={errors.due}
            />
            {clientMeeting && (
              <SelectField
                label="どちらの作業"
                options={ownerSideSchema.options.map((side) => ({
                  value: side,
                  label: side,
                }))}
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
            <p className="text-muted-foreground">会話では「{todo.due_text}」</p>
          )}
        </fieldset>
      </Card>
    </li>
  );
}
