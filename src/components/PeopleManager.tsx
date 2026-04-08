"use client";

import { useState } from "react";
import { Users, Plus, X } from "lucide-react";
import { Person } from "@/app/page";

const AVATAR_COLORS = [
  "bg-indigo-500", "bg-pink-500", "bg-emerald-500", 
  "bg-amber-500", "bg-cyan-500", "bg-rose-500", "bg-violet-500"
];

interface Props {
  people: Person[];
  setPeople: React.Dispatch<React.SetStateAction<Person[]>>;
}

export default function PeopleManager({ people, setPeople }: Props) {
  const [newName, setNewName] = useState("");

  const addPerson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const color = AVATAR_COLORS[people.length % AVATAR_COLORS.length];
    setPeople([...people, { 
      id: Math.random().toString(36).substring(7), 
      name: newName.trim(), 
      color 
    }]);
    setNewName("");
  };

  const removePerson = (id: string) => {
    setPeople(people.filter(p => p.id !== id));
  };

  return (
    <div className="glass-card p-6 rounded-2xl flex flex-col gap-4">
      <h2 className="text-xl font-bold flex items-center gap-2">
        <Users className="text-primary-500" /> Group Members
      </h2>

      <div className="flex flex-wrap gap-2 mb-2">
        {people.map((person) => (
          <div 
            key={person.id} 
            className="flex items-center gap-2 bg-white border border-slate-200 rounded-full py-1.5 pl-2 pr-3 shadow-sm animate-in"
          >
            <div className={`w-6 h-6 rounded-full flex-shrink-0 ${person.color} flex items-center justify-center text-white text-xs font-bold`}>
              {person.name.charAt(0).toUpperCase()}
            </div>
            <span className="text-sm font-medium pr-1">{person.name}</span>
            {people.length > 1 && (
              <button 
                onClick={() => removePerson(person.id)}
                className="w-4 h-4 bg-slate-100 hover:bg-slate-200 rounded-full flex items-center justify-center text-slate-500 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={addPerson} className="relative mt-2">
        <input 
          type="text" 
          placeholder="Add a friend..."
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-4 pr-12 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all font-medium"
        />
        <button 
          type="submit"
          className="absolute right-2 top-2 p-1.5 bg-primary-100 text-primary-600 rounded-lg hover:bg-primary-200 transition-colors"
        >
          <Plus className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
}
