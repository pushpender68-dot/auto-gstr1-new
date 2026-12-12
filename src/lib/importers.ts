import * as XLSX from "xlsx";
import Papa from "papaparse";
import type { Invoice } from "../types";
import { blankInvoice } from "../types";

type Row = Record<string, unknown>;
const cleanKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const pick = (row: Row, keys: string[]) => {
  const wanted = new Set(keys.map(cleanKey));
  const found = Object.entries(row).find(([key]) => wanted.has(cleanKey(key)));
  return found?.[1] ?? "";
};
const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/[,₹ ]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const str = (v: unknown) => v == null ? "" : String(v).trim();
const sectionName = (v: unknown, sheet = "") => {
  const s = (str(v) || sheet).toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (s.includes("B2B")) return "B2B";
  if (s.includes("B2CL") || s.includes("B2C LARGE")) return "B2C";
  if (s.includes("B2CS") || s.includes("B2C SMALL")) return "B2C";
  if (s.includes("EXP")) return "EXP";
  if (s.includes("CDNR") || s.includes("CREDITDEBITNOTE")) return "CDNR";
  if (s.includes("CDNUR")) return "CDNUR";
  if (s.includes("ATADJ") || s.includes("ADVANCEADJUST")) return "ATADJ";
  if (s.includes("AT")) return "AT";
  if (s.includes("HSN")) return "HSN";
  return "B2B";
};

export function normalizeRows(rows: Row[], sheetName = ""): Invoice[] {
  return rows.filter(row => Object.values(row).some(v => str(v) !== "")).map(row => {
    const x = blankInvoice();
    x.gstin = str(pick(row, ["gstin", "gstinuin", "recipientgstin", "ctin"])).toUpperCase();
    x.recipient = str(pick(row, ["receivername", "recipient", "partyname", "customername", "tradelegalname", "trdnm"]));
    x.invoiceNo = str(pick(row, ["invoiceno", "invoicenumber", "inum", "documentnumber", "billno", "ntnum"]));
    x.date = str(pick(row, ["invoicedate", "date", "idt", "documentdate", "ntdt"]));
    x.invoiceValue = num(pick(row, ["invoicevalue", "totalinvoicevalue", "val", "totalamount"]));
    x.placeOfSupply = str(pick(row, ["placeofsupply", "pos", "statecode"]));
    x.reverseCharge = str(pick(row, ["reversecharge", "rchrg", "reversechargeapplicable"])) || "N";
    x.rate = num(pick(row, ["rate", "gstrate", "taxrate", "rt"]));
    x.taxableValue = num(pick(row, ["taxablevalue", "taxableamount", "txval"]));
    x.igst = num(pick(row, ["igst", "igstamount", "iamt"]));
    x.cgst = num(pick(row, ["cgst", "cgstamount", "camt"]));
    x.sgst = num(pick(row, ["sgst", "utgst", "sgstamount", "samt"]));
    x.cess = num(pick(row, ["cess", "cessamount", "csamt"]));
    x.hsn = str(pick(row, ["hsn", "hsncode", "hsnsac", "hsnsc"]));
    x.description = str(pick(row, ["description", "itemdescription", "productname", "hsndesc"]));
    x.quantity = num(pick(row, ["quantity", "qty", "qunt"]));
    x.uqc = str(pick(row, ["uqc", "unitquantitycode", "unit"])) || "OTH";
    x.section = sectionName(pick(row, ["section", "table", "returnsection"]), sheetName);
    if (!x.taxableValue && x.invoiceValue && !x.rate) x.taxableValue = x.invoiceValue;
    return x;
  });
}

function fromGstPortalJson(data: any): Invoice[] {
  const doc = data?.docdata ?? data?.data?.docdata ?? data?.data ?? data;
  const output: Invoice[] = [];
  const addInvoice = (header: Row, item: Row, section: string, gstin = "") => {
    const detail = (item.itm_det ?? item.item ?? item) as Row;
    const merged: Row = {
      ...header, ...detail, ctin: header.ctin ?? gstin,
      inum: header.inum ?? header.nt_num ?? header.ntnum,
      idt: header.idt ?? header.nt_dt ?? header.ntdt,
      val: header.val, pos: header.pos, rchrg: header.rchrg
    };
    const rows = normalizeRows([merged], section);
    if (rows[0]) { rows[0].section = section; output.push(rows[0]); }
  };
  const invoiceGroups: Array<[string, string]> = [
    ["b2b", "B2B"], ["b2ba", "B2B"], ["cdnr", "CDNR"], ["cdnra", "CDNR"],
    ["exp", "EXP"], ["expa", "EXP"], ["b2cl", "B2C"], ["b2cla", "B2C"],
    ["b2cs", "B2C"], ["b2csa", "B2C"], ["cdnur", "CDNUR"], ["cdnura", "CDNUR"]
  ];
  for (const [key, section] of invoiceGroups) {
    const groups = doc?.[key];
    if (!Array.isArray(groups)) continue;
    for (const group of groups) {
      const invoices = Array.isArray(group.inv) ? group.inv : [group];
      for (const inv of invoices) {
        const items = Array.isArray(inv.itms) ? inv.itms : [inv];
        for (const item of items) addInvoice({ ...inv, ctin: group.ctin ?? inv.ctin }, item, section, group.ctin ?? "");
      }
    }
  }
  return output;
}

export async function parseFile(file: File): Promise<Invoice[]> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "csv" || ext === "txt") {
    const parsed = Papa.parse<Row>(await file.text(), { header: true, skipEmptyLines: true, dynamicTyping: false });
    if (parsed.errors.length) throw new Error(parsed.errors[0].message);
    return normalizeRows(parsed.data, file.name);
  }
  if (ext === "xlsx" || ext === "xls") {
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
    return workbook.SheetNames.flatMap(name => {
      const rows = XLSX.utils.sheet_to_json<Row>(workbook.Sheets[name], { defval: "" });
      return normalizeRows(rows, name);
    });
  }
  if (ext === "json") {
    const data = JSON.parse(await file.text());
    const gstRows = fromGstPortalJson(data);
    if (gstRows.length) return gstRows;
    const rows = Array.isArray(data) ? data : data.invoices ?? data.data ?? data.b2b ?? data.docdata?.b2b ?? [];
    if (!Array.isArray(rows)) throw new Error("Could not find supported invoice records in this JSON file.");
    return normalizeRows(rows as Row[], file.name);
  }
  if (ext === "pdf") {
    const pdfjs = await import("pdfjs-dist");
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    let hasText = false;
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      if (content.items.some((item: any) => "str" in item && item.str.trim())) hasText = true;
    }
    if (!hasText) throw new Error("This PDF is scanned/image-only. OCR is not available yet. Please use Excel or CSV for now.");
    throw new Error("This PDF contains text, but its invoice layout needs a mapping profile before automatic extraction. Excel, CSV and JSON imports are supported.");
  }
  throw new Error("Unsupported file. Choose PDF, XLS, XLSX, CSV or JSON.");
}
