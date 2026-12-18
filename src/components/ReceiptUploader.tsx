"use client";

import { useState, useRef } from "react";
import Tesseract from "tesseract.js";
import { preprocessImage } from "@/lib/preprocessImage";
import { parseReceipt, type ParsedReceipt } from "@/lib/parseReceipt";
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
      let best = parseReceipt((await worker.recognize(await preprocessImage(file))).data.text);
      const ok = (r: ParsedReceipt) => r.items.length > 0 && r.total !== null && Math.abs(sumOf(r) - r.total) < 0.01;
      if (!ok(best)) {
        const second = parseReceipt(
          (await worker.recognize(await preprocessImage(file, { flatten: false }))).data.text
        );
        if (gap(second) < gap(best)) best = second;
      }
      await worker.terminate();

      const { items: parsed, total } = best;
      const newItems: Item[] = parsed.map((p) => ({
        id: Math.random().toString(36).substring(7),
        name: p.name,
        price: p.price,
        assignees: [],
      }));

      if (newItems.length > 0) {
        setItems((prev) => [...prev, ...newItems]);
        const sum = newItems.reduce((acc, i) => acc + i.price, 0);
        // Receipt total usually includes service/tax, so only warn when items EXCEED it
        // or are far below it: that means a price or an item was misread.
        if (total !== null && (sum > total + 0.01 || sum < total * 0.8)) {
          setNote(
            `Items add up to ${sum.toFixed(3)} but the receipt total is ${total.toFixed(3)}. Please check the prices.`
          );
        }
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
