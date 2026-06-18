"use client";

import { Item, Person } from "@/app/page";
import { Split, Trash2, Check } from "lucide-react";
import clsx from "clsx";

interface SplitBoardProps {
  items: Item[];
  setItems: React.Dispatch<React.SetStateAction<Item[]>>;
  people: Person[];
}

export default function SplitBoard({
  items,
  setItems,
  people,
}: SplitBoardProps) {
  const togglePerson = (itemId: string, personId: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const isAssigned = item.assignees.includes(personId);
        return {
          ...item,
          assignees: isAssigned
            ? item.assignees.filter((id) => id !== personId)
            : [...item.assignees, personId],
        };
      }),
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="glass-card p-6 rounded-2xl flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Split className="text-primary-500" /> Split Board
        </h2>
        <span className="text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded-full">
          Click a person to assign
        </span>
      </div>

      <div className="flex flex-col gap-3 mt-2">
        {items.length === 0 ? (
          <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-xl text-slate-400">
            No items yet. Upload a receipt!
          </div>
        ) : (
          items.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              people={people}
              onTogglePerson={(personId) => togglePerson(item.id, personId)}
              onRemove={() => removeItem(item.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}

function ItemRow({
  item,
  people,
  onTogglePerson,
  onRemove,
}: {
  item: Item;
  people: Person[];
  onTogglePerson: (personId: string) => void;
  onRemove: () => void;
}) {
  const isShared = item.assignees.length > 1;

  return (
    <div className="flex flex-col gap-2.5 bg-white p-3 rounded-xl border border-slate-200 shadow-sm hover:border-primary-300 transition-all">
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <p className="font-medium text-slate-800 truncate">{item.name}</p>
          <div className="text-sm font-bold text-primary-600">
            ${item.price.toFixed(2)}
          </div>
        </div>

        {isShared && (
          <span className="text-[10px] font-bold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-md">
            SHARED
          </span>
        )}

        <button
          onClick={onRemove}
          className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center gap-3 flex-wrap pt-2 border-t border-slate-100">
        {people.map((p) => {
          const selected = item.assignees.includes(p.id);
          return (
            <button
              key={p.id}
              onClick={() => onTogglePerson(p.id)}
              className={clsx(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all",
                selected
                  ? `${p.color} text-white border-transparent`
                  : "bg-slate-50 text-slate-500 border-slate-200 hover:border-primary-300",
              )}
            >
              {selected && <Check className="w-3 h-3" />}
              {p.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
