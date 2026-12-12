export type Invoice = {
  id: string; section: string; gstin: string; recipient: string; invoiceNo: string;
  date: string; invoiceValue: number; placeOfSupply: string; reverseCharge: string;
  rate: number; taxableValue: number; igst: number; cgst: number; sgst: number; cess: number;
  hsn: string; description: string; quantity: number; uqc: string;
};
export const blankInvoice = (): Invoice => ({
  id: crypto.randomUUID(), section: "B2B", gstin: "", recipient: "", invoiceNo: "", date: "",
  invoiceValue: 0, placeOfSupply: "", reverseCharge: "N", rate: 0, taxableValue: 0,
  igst: 0, cgst: 0, sgst: 0, cess: 0, hsn: "", description: "", quantity: 0, uqc: "OTH"
});