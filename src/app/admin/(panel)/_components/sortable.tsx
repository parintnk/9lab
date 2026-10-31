"use client";
import { useState, type CSSProperties, type ReactNode } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, rectSortingStrategy, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVerticalIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

type Id = string | number;

/**
 * Drag-and-drop ordering (dnd-kit). Mouse, touch and keyboard (focus the grip, Space, arrow keys, Space).
 * Items are dragged by their grip only, so text fields inside a row stay usable. `id` must be stable: it keeps
 * dnd-kit's generated aria ids identical on server and client (no hydration mismatch).
 */
export function SortableArea({ id, ids, layout = "list", onMove, children }: { id: string; ids: Id[]; layout?: "list" | "grid"; onMove: (from: number, to: number) => void; children: ReactNode }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), // a click on a button inside a row is not a drag
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const end = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onMove(ids.indexOf(active.id as Id), ids.indexOf(over.id as Id));
  };
  return (
    <DndContext id={id} sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
      <SortableContext items={ids} strategy={layout === "grid" ? rectSortingStrategy : verticalListSortingStrategy}>{children}</SortableContext>
    </DndContext>
  );
}

/** Wire one item: put `ref` and `style` on its element and `handle` on a <DragHandle />. */
export function useSortableItem(id: Id) {
  const s = useSortable({ id });
  const style: CSSProperties = {
    transform: CSS.Transform.toString(s.transform), transition: s.transition,
    ...(s.isDragging && { zIndex: 20, opacity: 0.85, position: "relative" as const }),
  };
  return { ref: s.setNodeRef, style, handle: { ...s.attributes, ...s.listeners }, dragging: s.isDragging };
}

export function DragHandle({ handle, label = "Drag to reorder", className = "" }: { handle: object; label?: string; className?: string }) {
  return (
    <Button type="button" variant="ghost" size="icon-sm" aria-label={label} title={label} className={`cursor-grab touch-none active:cursor-grabbing ${className}`} {...handle}>
      <GripVerticalIcon />
    </Button>
  );
}

/**
 * Local copy of a server list that follows the server (after router.refresh) but can be reordered instantly.
 * `move(from, to)` returns the new order; the caller saves it and refreshes (which snaps back if the save failed).
 */
export function useOrdered<T>(fromServer: T[]) {
  const [seen, setSeen] = useState(fromServer);
  const [items, setItems] = useState(fromServer);
  if (fromServer !== seen) { setSeen(fromServer); setItems(fromServer); } // new data from the server wins
  const move = (from: number, to: number) => {
    if (from < 0 || to < 0 || from === to) return null;
    const next = arrayMove(items, from, to);
    setItems(next);
    return next;
  };
  return { items, move, set: setItems };
}
