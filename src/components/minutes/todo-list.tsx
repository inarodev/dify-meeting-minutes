import { PlusIcon } from "lucide-react";
import { TodoRow } from "@/components/minutes/todo-row";
import { Section } from "@/components/layout/section";
import { Button } from "@/components/ui/button";
import { type Todo, UNDECIDED } from "@/schemas/minutes";

type Props = {
  todos: Todo[];
  assignees: string[];
  clientMeeting: boolean;
  fieldErrors: Record<string, string>;
  onChange: (todos: Todo[]) => void;
};

const NEW_TODO: Todo = {
  task: "",
  assignee: UNDECIDED,
  due: UNDECIDED,
  due_text: "",
  topic: "",
  owner_side: "自社",
};

export function TodoList({
  todos,
  assignees,
  clientMeeting,
  fieldErrors,
  onChange,
}: Props) {
  return (
    <Section id="todos" title={`ToDo（${todos.length}件）`}>
      {todos.length ? (
        <ul className="flex flex-col gap-3">
          {todos.map((todo, i) => (
            <TodoRow
              key={i}
              todo={todo}
              index={i}
              assignees={assignees}
              clientMeeting={clientMeeting}
              errors={{
                task: fieldErrors[`draft.todos.${i}.task`],
                due: fieldErrors[`draft.todos.${i}.due`],
              }}
              onChange={(next) =>
                onChange(todos.map((t, j) => (j === i ? next : t)))
              }
              onRemove={() => onChange(todos.filter((_, j) => j !== i))}
            />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          該当するToDoはありません
        </p>
      )}
      <Button
        variant="outline"
        className="self-start"
        onClick={() => onChange([...todos, NEW_TODO])}
      >
        <PlusIcon aria-hidden="true" data-icon="inline-start" />
        ToDoを追加
      </Button>
    </Section>
  );
}
