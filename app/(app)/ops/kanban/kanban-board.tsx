"use client";

import {
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updateTaskStatusAction } from "@/app/(app)/ops/tasks/actions";
import { Block } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import type { Task, TaskStatus } from "@/lib/state/types";

const COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: "todo", label: "A fazer" },
  { id: "doing", label: "Em andamento" },
  { id: "blocked", label: "Bloqueadas" },
  { id: "done", label: "Concluídas" },
];

export function KanbanBoard({ initialTasks }: { initialTasks: Task[] }) {
  const [tasks, setTasks] = useState(initialTasks);
  const [, startTransition] = useTransition();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );

  function onDragEnd(e: DragEndEvent) {
    const taskId = String(e.active.id);
    const newStatus = e.over?.id as TaskStatus | undefined;
    if (!newStatus || !COLUMNS.some((c) => c.id === newStatus)) return;
    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.status === newStatus) return;
    // Optimistic
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t)),
    );
    startTransition(async () => {
      try {
        await updateTaskStatusAction(taskId, newStatus);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Falha ao atualizar.");
        // Revert
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId ? { ...t, status: task.status } : t,
          ),
        );
      }
    });
  }

  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div className="grid gap-3 md:grid-cols-4">
        {COLUMNS.map((col) => (
          <DroppableColumn key={col.id} id={col.id} label={col.label}>
            {tasks
              .filter((t) => t.status === col.id)
              .map((t) => (
                <DraggableCard key={t.id} task={t} />
              ))}
          </DroppableColumn>
        ))}
      </div>
    </DndContext>
  );
}

function DroppableColumn({
  id,
  label,
  children,
}: {
  id: TaskStatus;
  label: string;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const items = Array.isArray(children) ? children : [children];
  return (
    <div
      ref={setNodeRef}
      className={isOver ? "rounded-lg ring-2 ring-ring/40" : undefined}
    >
      <Block>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">{label}</h3>
          <Badge variant="outline" className="text-xs">
            {items.length}
          </Badge>
        </div>
        <div className="mt-3 min-h-12 space-y-2">
          {items.length === 0 ? (
            <p className="rounded-md border border-dashed border-border/60 p-3 text-center text-xs text-muted-foreground">
              arraste aqui
            </p>
          ) : (
            children
          )}
        </div>
      </Block>
    </div>
  );
}

function DraggableCard({ task }: { task: Task }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: task.id });
  const style: React.CSSProperties = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        zIndex: 50,
      }
    : {};
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`cursor-grab rounded-md border border-border/60 bg-card p-3 text-sm shadow-sm active:cursor-grabbing ${isDragging ? "opacity-50" : ""}`}
    >
      <p className="font-medium">{task.title}</p>
      {task.assignee ? (
        <p className="text-xs text-muted-foreground">{task.assignee}</p>
      ) : null}
      {task.due_date ? (
        <p className="text-[11px] text-muted-foreground">
          vence {task.due_date}
        </p>
      ) : null}
    </div>
  );
}
