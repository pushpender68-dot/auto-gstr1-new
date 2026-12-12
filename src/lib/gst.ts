import type { Invoice } from "../types";

export type ValidationIssue = { id: string; field: string; severity: "error" | "warning"; message: string };

export function calculateTaxes(row: Invoice, intraState: boolean): Invoice {
  const taxable = Math.round((Number(row.taxableValue) || 0) * 100) / 100;
  const rate = Math.max(0, Number(row.rate) || 0);
  const total = Math.round(taxable * rate) / 100;
  const cess = Math.max(0, Number(row.cess) || 0);
  return {
    ...row,
    taxableValue: taxable,
    igst: intraState ? 0 : Math.round(total * 100) / 100,
    cgst: intraState ? Math.round(total * 50) / 100 : 0,
    sgst: intraState ? Math.round(total * 50) / 100 : 0,
    cess
  };
}

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const validDate = (value: string) => {
  const v = value.trim();
  if (!v) return false;
  const iso = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(v);
  const indian = /^(\\d{2})[-/](\\d{2})[-/](\\d{4})$/.exec(v);
  const parts = iso ? [Number(iso[1]), Number(iso[2]), Number(iso[3])] : indian ? [Number(indian[3]), Number(indian[2]), Number(indian[1])] : null;
  if (!parts) return !Number.isNaN(new Date(v).getTime());
  const [year, month, day] = parts;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
};

export function validateInvoices(rows: Invoice[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const add = (field: string, severity: "error" | "warning", message: string) => issues.push({ id: row.id, field, severity, message });
    if (!row.invoiceNo.trim()) add("Invoice number", "error", "Invoice number is required.");
    if (!validDate(row.date)) add("Invoice date", "error", "Enter a valid invoice date.");
    if (!Number.isFinite(row.taxableValue) || row.taxableValue < 0) add("Taxable value", "error", "Taxable value must be zero or greater.");
    if (!Number.isFinite(row.rate) || row.rate < 0 || row.rate > 100) add("Tax rate", "error", "Tax rate must be between 0 and 100.");
    if (["B2B", "CDNR"].includes(row.section) && !GSTIN_RE.test(row.gstin.toUpperCase())) add("GSTIN", "error", "Enter a valid 15-character GSTIN for this section.");
    if (!row.hsn.trim()) add("HSN", "warning", "HSN/SAC is missing; check the applicable reporting requirement.");
    if (row.section === "B2B" && row.gstin && !GSTIN_RE.test(row.gstin.toUpperCase())) add("GSTIN", "error", "GSTIN format is invalid.");
    const key = [row.section, row.gstin, row.invoiceNo.toLowerCase(), row.date].join("|");
    if (seen.has(key)) add("Invoice", "warning", "Possible duplicate invoice row.");
    seen.add(key);
    const computed = row.igst + row.cgst + row.sgst + row.cess;
    if (row.invoiceValue && Math.abs(row.invoiceValue - row.taxableValue - computed) > 1) add("Invoice value", "warning", "Invoice value differs from taxable value plus recorded taxes by more than ₹1.");
    if (row.igst > 0 && (row.cgst > 0 || row.sgst > 0)) add("Tax split", "error", "IGST and CGST/SGST are both populated; review place of supply.");
  }
  return issues;
}

export function buildWorkingJson(rows: Invoice[]) {
  const sections: Record<string, Invoice[]> = {};
  for (const row of rows) (sections[row.section] ??= []).push(row);
  return {
    tool: "Auto GSTR-1",
    format: "internal-working-format",
    gstnPortalUploadReady: false,
    generatedAt: new Date().toISOString(),
    note: "Internal working data only. Map and validate against the current official GSTN GSTR-1 schema before portal upload.",
    summary: Object.fromEntries(Object.entries(sections).map(([key, values]) => [key, {
      invoiceRows: values.length,
      taxableValue: round(values.reduce((sum, x) => sum + x.taxableValue, 0)),
      igst: round(values.reduce((sum, x) => sum + x.igst, 0)),
      cgst: round(values.reduce((sum, x) => sum + x.cgst, 0)),
      sgst: round(values.reduce((sum, x) => sum + x.sgst, 0)),
      cess: round(values.reduce((sum, x) => sum + x.cess, 0))
    }])),
    invoices: rows
  };
}
const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
