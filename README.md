# Auto GSTR-1

Independent, local-first GSTR-1 preparation workspace.

## Run locally

```bash
npm install
npm run dev
```

## Current implemented foundation

- Responsive dashboard and editable invoice register.
- CSV, XLS/XLSX and basic JSON-array import.
- PDF text-layer detection. Arbitrary PDF invoices are not auto-mapped yet.
- Browser-session persistence via local storage.
- Downloadable CSV import template.
- HSN/UQC/rate grouped summary.
- GSTIN/date/required-field/duplicate/tax consistency review warnings.
- Basic tax split helper and internal working JSON export.

## Important limitations

This project is not yet a complete GST Offline Tool replacement. The JSON export is an internal working format and is not certified for GST portal upload. The official GSTN schema must be downloaded from the GST Developer Portal for the applicable GSTR-1 API version and implemented exactly. GSTN documentation says third-party JSON can be uploaded only when it follows the portal's specified format; it also documents a 5 MB upload limit and section-wise JSON preparation. See the official [GSTN offline tool manual](https://tutorial.gst.gov.in/downloads/invoiceuploadofflineutility.pdf) and [GST portal known-issues guide](https://tutorial.gst.gov.in/offlineutilities/gsterrorandresolution/gstissuesandsuggestedsolutions.pdf).

## Next engineering work

1. Map each current GSTR-1 section and amendment table to the exact current GSTN payload.
2. Add schema-driven validation and 5 MB file splitting at valid record boundaries.
3. Implement actual official workbook/CSV template column mappings and grouped invoice line items.
4. Add scanned PDF OCR plus a human confirmation workflow.
5. Add unit tests with sanitized offline-tool-generated JSON fixtures and verify portal acceptance in a test workflow.

Never file without reviewing source invoices, tax treatment, HSN/UQC and the final portal preview.
