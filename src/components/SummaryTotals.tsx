"use client";

import { useMemo, useState } from "react";
import { Calculator, Share2, DollarSign, Download, Check } from "lucide-react";
import { Item, Person } from "@/app/page";

interface Props {
  items: Item[];
  people: Person[];
  tax: number;
  setTax: (val: number) => void;
  tip: number;
  setTip: (val: number) => void;
}

export default function SummaryTotals({ items, people, tax, setTax, tip, setTip }: Props) {
  const [copied, setCopied] = useState(false);

  // Calculate Subtotals
  const totals = useMemo(() => {
    let subtotal = 0;
    const personTotals: Record<string, { subtotal: number; total: number; items: Item[] }> = {};
    
    people.forEach(p => {
      personTotals[p.id] = { subtotal: 0, total: 0, items: [] };
    });

    items.forEach(item => {
      subtotal += item.price;
      
      if (item.assignees.length > 0) {
        const splitPrice = item.price / item.assignees.length;
        item.assignees.forEach(personId => {
          if (personTotals[personId]) {
            personTotals[personId].subtotal += splitPrice;
            personTotals[personId].items.push(item);
          }
        });
      }
    });

    // Proportional Tax & Tip
    const ratioTax = tax ? tax / subtotal : 0;
    const ratioTip = tip ? tip / subtotal : 0;

    let grandTotal = subtotal + tax + tip;

    people.forEach(p => {
      const pSub = personTotals[p.id].subtotal;
      personTotals[p.id].total = pSub + (pSub * ratioTax) + (pSub * ratioTip);
    });

    return { subtotal, grandTotal, personTotals };
  }, [items, people, tax, tip]);

  const handleShare = async () => {
    let text = "🧾 SplitSmart Summary\n\n";
    
    people.forEach(p => {
      const pTotal = totals.personTotals[p.id].total;
      if (pTotal > 0) {
        text += `${p.name}: $${pTotal.toFixed(2)}\n`;
      }
    });

    text += `\nSubtotal: $${totals.subtotal.toFixed(2)}`;
    if (tax > 0) text += `\nTax: $${tax.toFixed(2)}`;
    if (tip > 0) text += `\nTip: $${tip.toFixed(2)}`;
    text += `\nGrand Total: $${totals.grandTotal.toFixed(2)}`;

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy text", err);
    }
  };

  return (
    <div className="glass-card p-6 rounded-2xl flex flex-col gap-6 animate-in">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Calculator className="text-primary-500" /> Summary
        </h2>
        
        <button 
          onClick={handleShare}
          className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-slate-800 transition-all shrink-0"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
          {copied ? "Copied!" : "Share Link"}
        </button>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Left Col: Extras */}
        <div className="flex-1 flex flex-col gap-4 border-r border-slate-100 pr-0 md:pr-6">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-slate-600 block">Subtotal</label>
            <div className="text-2xl font-bold">${totals.subtotal.toFixed(2)}</div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-semibold text-slate-600 block mb-1">Add Tax ($)</label>
              <div className="relative">
                <DollarSign className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input 
                  type="number" 
                  min="0"
                  step="0.01"
                  value={tax || ""}
                  onChange={(e) => setTax(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-9 pr-3 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all"
                  placeholder="0.00"
                />
              </div>
            </div>
            
            <div>
              <label className="text-sm font-semibold text-slate-600 block mb-1">Add Tip ($)</label>
              <div className="relative">
                <DollarSign className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input 
                  type="number" 
                  min="0"
                  step="0.01"
                  value={tip || ""}
                  onChange={(e) => setTip(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-9 pr-3 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all"
                  placeholder="0.00"
                />
              </div>
            </div>
          </div>

          <div className="bg-primary-50 p-4 rounded-xl mt-auto">
            <span className="text-sm font-bold text-primary-600 block mb-1">Grand Total</span>
            <div className="text-3xl font-black text-primary-700">${totals.grandTotal.toFixed(2)}</div>
          </div>
        </div>

        {/* Right Col: Per Person Breakdown */}
        <div className="flex-1 flex flex-col gap-3">
          <h3 className="font-semibold text-slate-700 mb-2">Individual Tally</h3>
          
          <div className="flex flex-col gap-3 max-h-[300px] overflow-y-auto pr-2">
            {people.map(person => {
              const data = totals.personTotals[person.id];
              return (
                <div key={person.id} className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold ${person.color}`}>
                      {person.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-semibold text-slate-800">{person.name}</div>
                      <div className="text-xs text-slate-500">{data.items.length} items</div>
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <div className="font-bold text-slate-900">${data.total.toFixed(2)}</div>
                  </div>
                </div>
              );
            })}
          </div>
          
        </div>
      </div>
    </div>
  );
}
