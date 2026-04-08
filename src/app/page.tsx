"use client";

import { useState } from "react";
import ReceiptUploader from "@/components/ReceiptUploader";
import PeopleManager from "@/components/PeopleManager";
import SplitBoard from "@/components/SplitBoard";
import SummaryTotals from "@/components/SummaryTotals";

export type Item = {
  id: string;
  name: string;
  price: number;
  assignees: string[]; // array of person IDs
};

export type Person = {
  id: string;
  name: string;
  color: string;
};

export default function Home() {
  const [items, setItems] = useState<Item[]>([]);
  const [people, setPeople] = useState<Person[]>([
    { id: "1", name: "You", color: "bg-indigo-500" },
  ]);

  const [tax, setTax] = useState<number>(0);
  const [tip, setTip] = useState<number>(0);

  return (
    <main className="min-h-screen p-4 md:p-8 max-w-7xl mx-auto flex flex-col gap-8 animate-fade-in-up">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-primary-600 to-purple-600">
            SplitSmart
          </h1>
          <p className="text-sm text-slate-500 mt-1">Split bills effortlessly with OCR & Drag-n-Drop</p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 flex flex-col gap-6">
          <ReceiptUploader setItems={setItems} />
          <PeopleManager people={people} setPeople={setPeople} />
        </div>

        <div className="lg:col-span-2 flex flex-col gap-6">
          <SplitBoard 
            items={items} 
            setItems={setItems} 
            people={people} 
          />
          
          <SummaryTotals 
            items={items} 
            people={people} 
            tax={tax} setTax={setTax}
            tip={tip} setTip={setTip}
          />
        </div>
      </div>
    </main>
  );
}
