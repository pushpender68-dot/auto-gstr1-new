import * as XLSX from "xlsx";
import Papa from "papaparse";
import type { Invoice } from "../types";
import { blankInvoice } from "../types";

const pick = (row: Record<string, unknown>, keys: string[]) => {
  const entries = Object.entries(row);
  const found = entries.find(([key]) => keys.includes(key.toLowerCase().replace(/[^a-z0-9]/g, "")));
  return found?.[1] ?? "";
};
const num = (v: unknown) => Number(String(v ?? "").replace(/[,₹ ]/g, "")) || 0;
const str = (v: unknown) => String(v ?? "").trim();

export function normalizeRows(rows: Record<string, unknown>[]): Invoice[] {
  return rows.filter(row => Object.values(row).some(v => str(v) !== "")).map(row => {
    const x = blankInvoice();
    x.gstin = str(pick(row, ["gstin", "gstinuin", "recipientgstin", "ctin"]));
    x.recipient = str(pick(row, ["receivername", "recipient", "partyname", "customername", "tradelegalname"]));
    x.invoiceNo = str(pick(row, ["invoiceno", "invoicenumber", "inum", "documentnumber", "billno"]));
    x.date = str(pick(row, ["invoicedate", "date", "idt", "documentdate"]));
    x.invoiceValue = num(pick(row, ["invoicevalue", "totalinvoicevalue", "val", "totalamount"]));
    x.placeOfSupply = str(pick(row, ["placeofsupply", "pos", "statecode"]));
    x.reverseCharge = str(pick(row, ["reversecharge", "rchrg", "reversechargeapplicable"])) || "N";
    x.rate = num(pick(row, ["rate", "gstrate", "taxrate"]));
    x.taxableValue = num(pick(row, ["taxablevalue", "taxableamount", "txval"]));
    x.igst = num(pick(row, ["igst", "igstamount"]));
    x.cgst = num(pick(row, ["cgst", "cgstamount"]));
    x.sgst = num(pick(row, ["sgst", "utgst", "sgstamount"]));
    x.cess = num(pick(row, ["cess", "cessamount"]));
    x.hsn = str(pick(row, ["hsn", "hsncode", "hsnsac"]));
    x.description = str(pick(row, ["description", "itemdescription", "productname"]));
    x.quantity = num(pick(row, ["quantity", "qty"]));
    x.uqc = str(pick(row, ["uqc", "unitquantitycode", "unit"])) || "OTH";
    const section = str(pick(row, ["section", "table", "returnsection"])).toUpperCase();
    if (section) x.section = section;
    if (!x.taxableValue && x.invoiceValue) x.taxableValue = x.invoiceValue;
    return x;
  });
}
export async function parseFile(file: File): Promise<Invoice[]> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "csv" || ext === "txt") {
    const text = await file.text();
    const parsed = Papa.parse<Record<string, unknown>>(text, { header: true, skipEmptyLines: true, dynamicTyping: false });
    if (parsed.errors.length) throw new Error(parsed.errors[0].message);
    return normalizeRows(parsed.data);
  }
  if (ext === "xlsx" || ext === "xls") {
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
    const rows = workbook.SheetNames.flatMap(name => XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[name], { defval: "" }));
    return normalizeRows(rows);
  }
  if (ext === "json") {
    const data = JSON.parse(await file.text());
    const rows = Array.isArray(data) ? data : data.invoices ?? data.data ?? data.b2b ?? data.docdata ?? [];
    if (!Array.isArray(rows)) throw new Error("Could not find an invoice array in this JSON file.");
    return normalizeRows(rows as Record<string, unknown>[]);
  }
  if (ext === "pdf") {
    const pdfjs = await import("pdfjs-dist");
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const lines: string[] = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      lines.push(content.items.map((item: any) => "str" in item ? item.str : "").join(" "));
    }
    const text = lines.join("\n");
    if (!text.trim()) throw new Error("This PDF appears to be scanned or image-only. OCR is not enabled in this first build; use a text-based PDF or import Excel/CSV.");
    throw new Error("PDF text was extracted, but automatic invoice-field mapping is not reliable for arbitrary layouts yet. Convert the PDF to Excel/CSV or use the review template.");
  }
  throw new Error("Unsupported file. Choose PDF, XLS, XLSX, CSV or JSON.");
}