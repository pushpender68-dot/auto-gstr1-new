# Auto GSTR-1

Fresh independent React + TypeScript application for preparing GSTR-1 working data.

## Run locally

```bash
npm install
npm run dev
```

## Current foundation

- Local browser import for CSV, XLS/XLSX and basic JSON arrays.
- PDF text extraction detection; arbitrary PDF layouts are not auto-mapped yet. Scanned-PDF OCR is not included yet.
- Editable invoice register and working draft JSON export.
- No backend or paid AI API required for the current foundation.

## Important GST filing limitation

The exported JSON is an internal draft format and is **not certified as GST portal upload JSON**. Before filing, implement and validate every supported GSTR-1 section against the current official GSTN schema and test with sample files from the GST Offline Tool. Imported data must be reviewed by the taxpayer.
