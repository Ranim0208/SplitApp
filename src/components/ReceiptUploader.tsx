"use client";

import { useState, useRef } from "react";
import Tesseract from "tesseract.js";
import { preprocessImage } from "@/lib/preprocessImage";
import { parseReceipt, priceKey, type ParsedReceipt, type PriceConfidence } from "@/lib/parseReceipt";
import { UploadCloud, Loader2, FileImage } from "lucide-react";
import { Item } from "@/app/page";

interface Props {
  setItems: React.Dispatch<React.SetStateAction<Item[]>>;
}

export default function ReceiptUploader({ setItems }: Props) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const processImage = async (file: File) => {
    setIsProcessing(true);
    setProgress(0);
    setNote(null);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    try {
      const worker = await Tesseract.createWorker("fra+eng", 1, {
        logger: (m) => {
          if (m.status === "recognizing text") {
            setProgress(m.progress * 100);
          }
        },
      });
      await worker.setParameters({
        tessedit_pageseg_mode: Tesseract.PSM.SINGLE_BLOCK,
        preserve_interword_spaces: "1",
        user_defined_dpi: "300",
      });

      const sumOf = (r: ParsedReceipt) => r.items.reduce((acc, i) => acc + i.price, 0);
      // Distance between items and printed total (service/tax can make items < total, so
      // being under is penalised less than being over).
      const gap = (r: ParsedReceipt) => {
        if (r.total === null) return r.items.length ? 1 / r.items.length : Infinity;
        const d = r.total - sumOf(r);
        return d >= 0 ? d : -d * 3;
      };

      // Pass 1: shadow-free image. Pass 2 (only if the total does not match): plain upscaled image.
      const read = async (blob: Blob) => {
        const { data } = await worker.recognize(blob, {}, { text: true, blocks: true });
        const conf: PriceConfidence = new Map();
        for (const b of data.blocks ?? [])
          for (const p of b.paragraphs)
            for (const l of p.lines)
              for (const w of l.words) {
                if (!/\d[.,]\d{2,3}$/.test(w.text)) continue;
                const k = priceKey(w.text);
                conf.set(k, Math.min(conf.get(k) ?? 100, w.confidence));
              }
        return parseReceipt(data.text, conf);
      };

      let best = await read(await preprocessImage(file));
      const ok = (r: ParsedReceipt) => r.items.length > 0 && r.total !== null && Math.abs(sumOf(r) - r.total) < 0.01;
      if (!ok(best)) {
        const second = await read(await preprocessImage(file, { flatten: false }));
        if (gap(second) < gap(best)) best = second;
      }
      await worker.terminate();

      const { items: parsed, total, fixes } = best;
      const newItems: Item[] = parsed.map((p) => ({
        id: Math.random().toString(36).substring(7),
        name: p.name,
        price: p.price,
        assignees: [],
      }));

      if (newItems.length > 0) {
        setItems((prev) => [...prev, ...newItems]);
        const sum = newItems.reduce((acc, i) => acc + i.price, 0);
        const msgs: string[] = [];
        if (fixes.length > 0) {
          msgs.push(`Corrected a likely misread price using the receipt total (${fixes.join(", ")}).`);
        }
        if (total !== null && Math.abs(sum - total) > 0.001) {
          msgs.push(
            `Items add up to ${sum.toFixed(3)} but the receipt total is ${total.toFixed(3)}. ` +
              `If there is no service or tax, check the prices.`
          );
        }
        if (msgs.length > 0) setNote(msgs.join(" "));
      } else {
        alert("Could not automatically detect items. You can add them manually.");
      }

    } catch (err) {
      console.error(err);
      alert("Error processing receipt image");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processImage(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="glass-card p-6 rounded-2xl flex flex-col gap-4">
      <h2 className="text-xl font-bold flex items-center gap-2">
        <FileImage className="text-primary-500" /> Upload Receipt
      </h2>
      
      <div 
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => fileInput.current?.click()}
        className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center gap-4 cursor-pointer transition-colors ${
          isProcessing ? "border-primary-300 bg-primary-50" : "border-slate-300 hover:border-primary-500 hover:bg-slate-50"
        }`}
      >
        <input 
          type="file" 
          accept="image/*" 
          className="hidden" 
          ref={fileInput}
          onChange={(e) => e.target.files && processImage(e.target.files[0])}
          disabled={isProcessing}
        />
        
        {isProcessing ? (
          <>
            <Loader2 className="w-10 h-10 text-primary-500 animate-spin" />
            <div className="text-center">
              <p className="font-medium text-primary-700">Analyzing Receipt...</p>
              <div className="w-full bg-primary-100 rounded-full h-2 mt-3 w-48 overflow-hidden">
                <div 
                  className="bg-primary-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="w-16 h-16 rounded-full bg-primary-50 flex items-center justify-center">
              <UploadCloud className="w-8 h-8 text-primary-500" />
            </div>
            <div className="text-center">
              <p className="font-semibold">Click to upload or drag & drop</p>
              <p className="text-xs text-slate-500 mt-1">JPEG, PNG, WEBP</p>
            </div>
          </>
        )}
      </div>

      {previewUrl && !isProcessing && (
        <div className="mt-2 text-sm text-center text-slate-500">
           Image scanned! Check the items on the board.
        </div>
      )}
      {note && !isProcessing && (
        <div className="text-sm text-center text-amber-600">{note}</div>
      )}
    </div>
  );
}
