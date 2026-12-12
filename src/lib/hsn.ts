import type { Invoice } from "../types";

export type HsnSummary = { hsn: string; description: string; uqc: string; quantity: number; taxableValue: number; igst: number; cgst: number; sgst: number; cess: number; rates: number[] };

export function makeHsnSummary(rows: Invoice[]): HsnSummary[] {
  const map = new Map<string, HsnSummary>();
  for (const row of rows) {
    const key = [row.hsn.trim(), row.uqc.trim(), row.rate].join("|");
    const item = map.get(key) ?? { hsn: row.hsn, description: row.description, uqc: row.uqc, quantity: 0, taxableValue: 0, igst: 0, cgst: 0, sgst: 0, cess: 0, rates: [row.rate] };
    item.quantity += row.quantity;
    item.taxableValue += row.taxableValue;
    item.igst += row.igst; item.cgst += row.cgst; item.sgst += row.sgst; item.cess += row.cess;
    map.set(key, item);
  }
  return [...map.values()].sort((a,b) => a.hsn.localeCompare(b.hsn));
}
