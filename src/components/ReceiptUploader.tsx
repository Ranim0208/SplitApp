"use client";

import { useState, useRef } from "react";
import Tesseract from "tesseract.js";
import { UploadCloud, Loader2, FileImage } from "lucide-react";
import { Item } from "@/app/page";

interface Props {
  setItems: React.Dispatch<React.SetStateAction<Item[]>>;
}

export default function ReceiptUploader({ setItems }: Props) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const processImage = async (file: File) => {
    setIsProcessing(true);
    setProgress(0);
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

      const { data: { text } } = await worker.recognize(file);
      await worker.terminate();

      console.log("Texte brut extrait par Tesseract:", text); // TODO: retirer après debug

      // Simple regex to find items and prices
      // Matches: <Item Name> <Price> (e.g., "Pizza 20.50", "Burger $10.00", "Plat 15,500 DT")
      const lines = text.split("\n").filter((l) => l.trim().length > 0);
      const newItems: Item[] = [];
      const priceRegex = /([\d]+[.,][\d]{2,3})\s*(?:DT|TND|€|\$|EUR|USD)?\s*$/i;

      lines.forEach((line) => {
        const match = line.match(priceRegex);
        if (!match) return;

        const totalPriceStr = match[1].replace(",", ".");
        const totalPrice = parseFloat(totalPriceStr);
        const rest = line.replace(priceRegex, "").trim();

        // Detect a quantity multiplier so duplicate items become separate,
        // individually-assignable entries instead of a single merged item.
        // Handles "2 x Coca 6.000" / "2x Coca 6.000" and "Coca x2 6.000".
        let quantity = 1;
        let rawName = rest;

        const prefixMatch = rest.match(/^(\d+)\s*[xX]\s+(.+)$/);
        const suffixMatch = rest.match(/^(.+?)\s*[xX]\s*(\d+)$/);

        if (prefixMatch) {
          quantity = parseInt(prefixMatch[1], 10);
          rawName = prefixMatch[2];
        } else if (suffixMatch) {
          quantity = parseInt(suffixMatch[2], 10);
          rawName = suffixMatch[1];
        }

        const name = rawName.replace(/[^\w\s]/g, "").trim();

        if (!name || isNaN(totalPrice) || totalPrice <= 0 || quantity < 1) return;

        const unitPrice = quantity > 1 ? totalPrice / quantity : totalPrice;

        for (let i = 0; i < quantity; i++) {
          newItems.push({
            id: Math.random().toString(36).substring(7),
            name,
            price: unitPrice,
            assignees: [],
          });
        }
      });

      if (newItems.length > 0) {
        setItems((prev) => [...prev, ...newItems]);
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
           Image scanned successfully! Check the items on the board.
        </div>
      )}
    </div>
  );
}
