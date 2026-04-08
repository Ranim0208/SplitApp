"use client";

import { 
  DndContext, 
  useDraggable, 
  useDroppable, 
  DragEndEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors
} from "@dnd-kit/core";
import { Item, Person } from "@/app/page";
import { GripVertical, Split, Trash2 } from "lucide-react";
import clsx from "clsx";

interface SplitBoardProps {
  items: Item[];
  setItems: React.Dispatch<React.SetStateAction<Item[]>>;
  people: Person[];
}

export default function SplitBoard({ items, setItems, people }: SplitBoardProps) {
  const sensors = useSensors(
    useSensor(MouseSensor),
    useSensor(TouchSensor, {
      // Press and hold for 250ms to start dragging, allowing scrolling
      activationConstraint: {
        delay: 250,
        tolerance: 5,
      },
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { over, active } = event;
    if (!over) return; // Dropped outside

    const itemId = active.id as string;
    const personId = over.id as string;

    setItems((prev) => 
      prev.map(item => {
        if (item.id === itemId) {
          // If dropped on "remove" zone
          if (personId === "unassign") {
            return { ...item, assignees: [] };
          }
          // If not already assigned to this person, add them
          if (!item.assignees.includes(personId)) {
            return { ...item, assignees: [...item.assignees, personId] };
          }
        }
        return item;
      })
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter(item => item.id !== id));
  };

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="glass-card p-6 rounded-2xl flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Split className="text-primary-500" /> Split Board
          </h2>
          <span className="text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded-full">
            Drag items to people
          </span>
        </div>

        {/* Drop Zones (People) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <DroppablePerson id="unassign" name="Unassigned" color="bg-slate-300" isUtility />
          {people.map(person => (
            <DroppablePerson key={person.id} id={person.id} name={person.name} color={person.color} />
          ))}
        </div>

        {/* Items List */}
        <div className="flex flex-col gap-3 mt-4">
          {items.length === 0 ? (
            <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-xl text-slate-400">
              No items yet. Upload a receipt!
            </div>
          ) : (
            items.map(item => (
              <DraggableItem 
                key={item.id} 
                item={item} 
                people={people} 
                onRemove={() => removeItem(item.id)} 
              />
            ))
          )}
        </div>
      </div>
    </DndContext>
  );
}

// Droppable Person Card
function DroppablePerson({ id, name, color, isUtility }: { id: string; name: string; color: string; isUtility?: boolean }) {
  const { isOver, setNodeRef } = useDroppable({ id });

  return (
    <div 
      ref={setNodeRef}
      className={clsx(
        "relative rounded-xl p-4 flex flex-col items-center justify-center gap-2 border-2 transition-all",
        isOver ? "border-primary-500 bg-primary-50 scale-105" : "border-slate-100 bg-white",
        isUtility && isOver && "border-rose-500 bg-rose-50"
      )}
    >
      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold ${color}`}>
        {name.charAt(0).toUpperCase()}
      </div>
      <span className="text-sm font-semibold text-center truncate w-full">{name}</span>
    </div>
  );
}

// Draggable Item Row
function DraggableItem({ item, people, onRemove }: { item: Item; people: Person[]; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: item.id,
  });

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
    zIndex: 50,
  } : undefined;

  const assignedPeople = people.filter(p => item.assignees.includes(p.id));
  const isShared = assignedPeople.length > 1;

  return (
    <div 
      ref={setNodeRef}
      style={style}
      className={clsx(
        "flex items-center gap-3 bg-white p-3 rounded-xl border transition-all",
        isDragging ? "opacity-90 shadow-xl border-primary-500 scale-[1.02]" : "border-slate-200 shadow-sm hover:border-primary-300"
      )}
    >
      <div 
        {...listeners} 
        {...attributes}
        className="cursor-grab hover:bg-slate-100 p-2 rounded-lg text-slate-400 hover:text-slate-600 transition-colors"
        style={{ touchAction: 'none' }}
      >
        <GripVertical className="w-5 h-5" />
      </div>

      <div className="flex-1 min-w-0">
        <p className="font-medium text-slate-800 truncate">{item.name}</p>
        <div className="text-sm font-bold text-primary-600">${item.price.toFixed(2)}</div>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap flex-row-reverse max-w-[120px]">
        {assignedPeople.length === 0 ? (
          <span className="text-xs font-medium text-slate-400 bg-slate-100 px-2 py-1 rounded-full">Unassigned</span>
        ) : (
          assignedPeople.map(p => (
            <div 
              key={p.id} 
              className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold ring-2 ring-white ${p.color}`}
              title={p.name}
            >
              {p.name.charAt(0).toUpperCase()}
            </div>
          ))
        )}
        {isShared && (
          <span className="text-[10px] font-bold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-md mr-1">
            SHARED
          </span>
        )}
      </div>

      <button 
        onClick={onRemove}
        className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors ml-2"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}
