export type ParsedItem = { name: string; price: number };
export type ParsedReceipt = { items: ParsedItem[]; total: number | null; fixes: string[] };

type Entry = { name: string; qty: number; lineTotal: number; key: string };

/** OCR confidence (0-100) per printed price, keyed by its digits only ("32,000" -> "32000"). */
export type PriceConfidence = Map<string, number>;
export const priceKey = (s: string) => s.replace(/\D/g, "");

// Lines that are never purchased items.
const SKIP =
  /\b(net|pa\s?[yv]\s?[ec]r|sous[\s-]?total|sub[\s-]?total|total|tva|t\.v\.a|taxes?|timbre|service|rendu|monnaie|change|esp[eè]ces?|cash|carte|visa|ch[eè]que|montant|net\s*[àa]\s*payer|[àa]\s*payer|remise|discount|r[ée]duction|ticket|table|serveur|caisse|date|heure|t[ée]l|tel|mf|fax|merci|bonjour|facture|re[cç]u|pay[ée]|paiement|arrondi|tip|pourboire)\b/i;
// Fuzzy on purpose: OCR turns "Net A Payer" into "Nct A Paver", "Net À Pa yer", ...
const TOTAL_LINE = /\b(total|net|pa\s?[yv]\s?[ec]r|montant\s*(?:ttc|d[uû]))\b/i;
const SUBTOTAL_LINE = /sous[\s-]?total|sub[\s-]?total|hors\s*taxe|\bht\b/i;

// Price at end of line. Accepts "12,500", "12.500" and "9 000" (OCR often drops the comma),
// then an optional currency that OCR may garble ("DT" -> "py", "Dr", "0T").
const PRICE_END = /(?:^|\s)(\d{1,5}[.,]\d{2,3}|\d{1,3}\s\d{3})\s*(?:[A-Za-z€$]{1,3})?\s*[*#]?\s*$/;

/** Fix classic OCR digit mistakes inside numbers that look like prices (O->0, l->1, ...). */
function fixNumberToken(tok: string): string {
  if (!/[.,]/.test(tok) || !/\d/.test(tok)) return tok;
  if (!/^[\dOoIl|SB]+[.,][\dOoIlSB]{2,3}$/.test(tok)) return tok;
  return tok.replace(/[Oo]/g, "0").replace(/[Il|]/g, "1").replace(/S/g, "5").replace(/B/g, "8");
}

function normalizeLine(raw: string): string {
  return raw
    .replace(/[\u00a0\t]/g, " ")
    .replace(/(\d)\s+([.,])\s*(\d)/g, "$1$2$3") // "12 ,500" -> "12,500"
    .replace(/(\d)([.,])\s+(\d{2,3})\b/g, "$1$2$3") // "12, 500" -> "12,500"
    .split(/\s+/)
    .map(fixNumberToken)
    .join(" ")
    .trim();
}

const toNum = (s: string) => parseFloat(s.replace(/\s/, ".").replace(",", "."));

function cleanName(s: string): string {
  const name = s
    .replace(/^\d{3,}\s+/, "") // item codes / barcodes
    .replace(/[^\p{L}\p{N}\s&'’\-./%]/gu, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-./']+|[\s\-./']+$/g, "")
    .trim();
  return (name.match(/\p{L}/gu) ?? []).length >= 2 ? name : "";
}

export function parseReceipt(text: string, conf?: PriceConfidence): ParsedReceipt {
  const lines = text
    .split(/\r?\n/)
    .map(normalizeLine)
    .filter((l) => l.length > 0);

  const entries: Entry[] = [];
  const totals: number[] = [];
  let pendingName = ""; // text-only line that may be the name of the next price-only line

  for (const line of lines) {
    const m = line.match(PRICE_END);

    if (!m) {
      // "3 x 2,500 Jus d'orange": quantity x unit price, line total not printed
      const uf = line.match(/^(\d{1,2})\s*[xX×*]\s*(\d{1,5}[.,]\d{2,3})\s+(\p{L}.*)$/u);
      const ufName = uf ? cleanName(uf[3]) : "";
      if (uf && ufName && !SKIP.test(line) && +uf[1] >= 1 && +uf[1] <= 50) {
        entries.push({ name: ufName, qty: +uf[1], lineTotal: toNum(uf[2]) * +uf[1], key: priceKey(uf[2]) });
        pendingName = "";
        continue;
      }
      pendingName = cleanName(line) && !SKIP.test(line) ? cleanName(line) : "";
      continue;
    }

    let rest = line.slice(0, m.index!).trim();
    // "9 000" style price needs a real name before it, otherwise it is just two numbers
    if (/\s/.test(m[1]) && !/\p{L}{2}/u.test(rest)) {
      pendingName = "";
      continue;
    }
    const lineTotal = toNum(m[1]);

    if (TOTAL_LINE.test(line) && !SUBTOTAL_LINE.test(line)) {
      totals.push(lineTotal);
      if (entries.length > 0) break; // nothing after the total is an item
    }
    if (SKIP.test(line)) {
      pendingName = "";
      continue;
    }

    // Optional unit price right before the line total: "Coca 2 3.000 6.000"
    let unitPrice: number | null = null;
    const m2 = rest.match(PRICE_END);
    if (m2) {
      unitPrice = toNum(m2[1]);
      rest = rest.slice(0, m2.index!).trim();
    }

    let quantity = 1;
    let name = rest;

    // "2 x 3.000 Coca" (unit price after the multiplier)
    const unitFirst = rest.match(/^(\d{1,2})\s*[xX×*]\s*(\d{1,5}[.,]\d{2,3})\s+(.+)$/);
    const prefixX = rest.match(/^(\d{1,2})\s*[xX×*]\s*(.+)$/);
    const suffixX = rest.match(/^(.+?)\s*[xX×]\s*(\d{1,2})$/);
    const bareQty = rest.match(/^(\d{1,2})\s+(\p{L}.+)$/u);
    const midQty = rest.match(/^(.*\p{L})\s+(\d{1,2})$/u); // "Coca 2 3.000 6.000" -> "Coca 2"

    if (unitFirst) {
      quantity = +unitFirst[1];
      unitPrice = toNum(unitFirst[2]);
      name = unitFirst[3];
    } else if (prefixX) {
      quantity = +prefixX[1];
      name = prefixX[2];
    } else if (suffixX) {
      quantity = +suffixX[2];
      name = suffixX[1];
    } else if (unitPrice !== null && midQty) {
      quantity = +midQty[2];
      name = midQty[1];
    } else if (bareQty && +bareQty[1] <= 9 && (bareQty[2].match(/\p{L}/gu) ?? []).length >= 3) {
      quantity = +bareQty[1];
      name = bareQty[2];
    }

    // Two prices but no explicit quantity: infer it ("Coca 3.000 6.000" -> 2)
    if (quantity === 1 && unitPrice && unitPrice > 0) {
      const ratio = lineTotal / unitPrice;
      const n = Math.round(ratio);
      if (n >= 2 && n <= 20 && Math.abs(ratio - n) < 0.02) quantity = n;
    }

    let finalName = cleanName(name);
    if (!finalName && pendingName) finalName = pendingName;
    pendingName = "";

    if (!finalName || !(lineTotal > 0) || lineTotal >= 10000 || quantity < 1 || quantity > 50) continue;

    // A "line" that equals the sum of everything above is the total, whatever it is called.
    const prevSum = entries.reduce((a, e) => a + e.lineTotal, 0);
    if (entries.length >= 2 && Math.abs(lineTotal - prevSum) <= 0.02 * prevSum) {
      totals.push(lineTotal);
      break;
    }

    entries.push({ name: finalName, qty: quantity, lineTotal, key: priceKey(m[1]) });
  }

  const total = totals.length ? Math.max(...totals) : null;
  const fixes = total !== null ? repairWithTotal(entries, total, conf) : [];

  const items: ParsedItem[] = [];
  for (const e of entries) {
    const price = Math.round((e.lineTotal / e.qty) * 1000) / 1000;
    for (let i = 0; i < e.qty; i++) items.push({ name: e.name, price });
  }
  return { items, total, fixes };
}

// Digits OCR commonly mixes up.
const LOOKALIKE: Record<string, string> = {
  "0": "869", "1": "7", "3": "85", "5": "63", "6": "580", "7": "1", "8": "3069", "9": "80",
};

/**
 * If the items do not add up to the printed total, look for ONE price where swapping ONE digit
 * for a look-alike (3<->8, 5<->6, 0<->8...) makes the sum match the total exactly.
 * Applied only when that fix is unique, so a receipt with service/tax is left untouched.
 */
function repairWithTotal(entries: Entry[], total: number, conf?: PriceConfidence): string[] {
  const sum = entries.reduce((a, e) => a + e.lineTotal, 0);
  if (entries.length === 0 || Math.abs(sum - total) < 0.0005) return [];

  const hits: { idx: number; to: number }[] = [];
  entries.forEach((e, idx) => {
    const str = e.lineTotal.toFixed(3);
    for (let pos = 0; pos < str.length; pos++) {
      for (const alt of LOOKALIKE[str[pos]] ?? "") {
        const candidate = parseFloat(str.slice(0, pos) + alt + str.slice(pos + 1));
        if (Math.abs(sum - e.lineTotal + candidate - total) < 0.0005) hits.push({ idx, to: candidate });
      }
    }
  });

  // Several possible fixes (3.5 -> 8.5 or 13 -> 18?): trust the price the OCR was least sure about.
  const byEntry = new Map<number, number>();
  for (const h of hits) byEntry.set(h.idx, h.to);
  const distinctPerEntry = new Set(hits.map((h) => `${h.idx}:${h.to}`));
  let idx: number, to: number;
  if (distinctPerEntry.size === 1) {
    ({ idx, to } = hits[0]);
  } else if (conf) {
    const ranked = [...new Set(hits.map((h) => h.idx))]
      .map((i) => ({ i, c: conf.get(entries[i].key) ?? 100 }))
      .sort((a, b) => a.c - b.c);
    const sameEntryTwice = hits.filter((h) => h.idx === ranked[0].i).length > 1;
    if (ranked.length < 2 || ranked[1].c - ranked[0].c < 5 || sameEntryTwice) return [];
    idx = ranked[0].i;
    to = byEntry.get(idx)!;
  } else {
    return [];
  }
  const msg = `${entries[idx].name}: ${entries[idx].lineTotal.toFixed(3)} -> ${to.toFixed(3)}`;
  entries[idx].lineTotal = to;
  return [msg];
}
