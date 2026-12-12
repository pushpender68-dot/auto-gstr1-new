import { useMemo, useRef, useState } from "react";
import { Activity, ArrowDownToLine, ArrowUpFromLine, BadgeCheck, FileSpreadsheet, FileText, Files, Gauge, Plus, Search, ShieldCheck, Trash2, UploadCloud, X } from "lucide-react";
import { blankInvoice, type Invoice } from "./types";
import { parseFile } from "./lib/importers";
import { buildWorkingJson, validateInvoices } from "./lib/gst";
import { makeHsnSummary } from "./lib/hsn";

const money = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n || 0);
const demo: Invoice[] = [];\nconst STORAGE_KEY = "auto-gstr1-workspace-v1";\nfunction loadSaved(): Invoice[] { try { const value = localStorage.getItem(STORAGE_KEY); return value ? JSON.parse(value) as Invoice[] : demo; } catch { return demo; } }
export default function App() {
  const [rows, setRows] = useState<Invoice[]>(loadSaved);
  const [tab, setTab] = useState("All invoices");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useMemo(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rows)); } catch { setMessage("Browser storage is full. Export a backup JSON file."); } }, [rows]);\n  const totals = useMemo(() => rows.reduce((a, x) => ({ taxable: a.taxable + x.taxableValue, tax: a.tax + x.igst + x.cgst + x.sgst + x.cess }), { taxable: 0, tax: 0 }), [rows]);
  const issues = useMemo(() => validateInvoices(rows), [rows]);
  const hsnRows = useMemo(() => makeHsnSummary(rows), [rows]);
  const filtered = rows.filter(x => (tab === "All invoices" || x.section === tab) && [x.gstin,x.recipient,x.invoiceNo,x.hsn].join(" ").toLowerCase().includes(query.toLowerCase()));
  async function importFiles(files: FileList | File[]) {
    setBusy(true); setMessage("");
    try {
      let all: Invoice[] = [];
      for (const file of Array.from(files)) all = all.concat(await parseFile(file));
      setRows(old => [...old, ...all]);
      setMessage(all.length ? `Imported ${all.length} invoice rows. Please review every field before export.` : "No invoice rows were found in the selected file.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Import failed."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  function downloadTemplate() {\n    const csv = "section,gstin,recipient,invoiceNo,date,invoiceValue,placeOfSupply,reverseCharge,rate,taxableValue,igst,cgst,sgst,cess,hsn,description,quantity,uqc\\nB2B,,,,,,,,18,,,,,,,0,OTH\\n";\n    const blob = new Blob([csv], {type:"text/csv;charset=utf-8"}); const url=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download="auto-gstr1-import-template.csv"; a.click(); URL.revokeObjectURL(url);\n  }\n  function exportJson() {
    const payload = buildWorkingJson(rows);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "auto-gstr1-draft.json"; a.click(); URL.revokeObjectURL(url);
    setMessage("Draft JSON exported. This is an internal working format, not yet a GST portal upload file.");
  }
  const update = (id: string, key: keyof Invoice, value: string | number) => setRows(old => old.map(x => x.id === id ? { ...x, [key]: value } : x));
  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-mark">G</div><div><b>Auto GSTR-1</b><small>RETURNS WORKSPACE</small></div></div>
      <div className="workspace-label">WORKSPACE</div><button className="nav active"><Gauge size={17}/> Overview</button><button className="nav" onClick={() => setTab("All invoices")}><Files size={17}/> Sales invoices</button><button className="nav" onClick={() => setTab("HSN")}><FileSpreadsheet size={17}/> HSN summary</button>
      <div className="sidebar-bottom"><ShieldCheck size={17}/><span>Local-first processing<br/><small>Your files stay in this browser.</small></span></div>
    </aside>
    <main className="main"><header className="topbar"><div><span className="eyebrow">RETURNS / GSTR-1</span><h1>Return workspace</h1><p>Prepare, review and organise your outward supplies.</p></div><div className="top-actions"><span className="period">Financial year 2026–27</span><button className="btn primary" onClick={() => input.current?.click()}><UploadCloud size={16}/> Import data</button><input ref={input} hidden type="file" multiple accept=".pdf,.xls,.xlsx,.csv,.txt,.json" onChange={e => e.target.files && importFiles(e.target.files)}/></div></header>
      <section className="welcome"><div><div className="welcome-tag"><Activity size={14}/> GSTR-1 PREPARATION</div><h2>Your sales data, organised.</h2><p>Bring invoices together, check GST details and prepare your return data in one place.</p><button className="btn light" onClick={() => input.current?.click()}><ArrowUpFromLine size={16}/> Upload files</button></div><div className="welcome-art"><div className="art-card"><div className="art-line wide"/><div className="art-line"/><div className="art-chart"><i/><i/><i/><i/><i/><i/><i/></div><div className="art-foot"><span/><span/></div></div><div className="art-orb"/></div></section>
      {message && <div className="notice"><span>{message}</span><button onClick={() => setMessage("")}><X size={16}/></button></div>}
      <section className="stats"><div className="stat"><span>Total invoices</span><strong>{rows.length}</strong><small>Imported invoice rows</small></div><div className="stat"><span>Taxable value</span><strong>{money(totals.taxable)}</strong><small>Across current workspace</small></div><div className="stat"><span>Total tax</span><strong>{money(totals.tax)}</strong><small>IGST + CGST + SGST + cess</small></div><div className="stat"><span>Validation issues</span><strong className="pending">{issues.length}</strong><small>{issues.filter(x => x.severity === "error").length} errors · {issues.filter(x => x.severity === "warning").length} warnings</small></div></section>
      <section className="panel"><div className="panel-head"><div><h3>Sales register</h3><p>Review imported records and correct details.</p></div><div className="table-actions"><label className="search"><Search size={15}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search invoices"/></label><button className="btn outline" onClick={downloadTemplate}><ArrowDownToLine size={16}/> Template</button><button className="btn outline" onClick={() => setRows(old => [...old, blankInvoice()])}><Plus size={16}/> Add invoice</button><button className="btn primary" onClick={exportJson} disabled={!rows.length}><ArrowDownToLine size={16}/> Export JSON</button></div></div>
        <div className="tabs">{["All invoices","B2B","B2C","EXP","CDNR","HSN"].map(t => <button key={t} className={tab===t?"selected":""} onClick={() => setTab(t)}>{t}</button>)}</div>
        {busy && <div className="loading">Reading your files…</div>}
        {tab === "HSN" ? <div className="table-wrap"><table><thead><tr><th>HSN/SAC</th><th>DESCRIPTION</th><th>UQC</th><th>QUANTITY</th><th>TAXABLE VALUE</th><th>RATE</th><th>IGST</th><th>CGST</th><th>SGST</th><th>CESS</th></tr></thead><tbody>{hsnRows.map((h,i)=><tr key={h.hsn+"-"+h.uqc+"-"+i}><td>{h.hsn || "Missing"}</td><td>{h.description}</td><td>{h.uqc}</td><td>{h.quantity}</td><td>{money(h.taxableValue)}</td><td>{h.rates[0]}%</td><td>{money(h.igst)}</td><td>{money(h.cgst)}</td><td>{money(h.sgst)}</td><td>{money(h.cess)}</td></tr>)}</tbody></table>{!hsnRows.length && <div className="empty"><b>No HSN data yet</b><p>Import invoices with HSN/SAC and quantity details.</p></div>}</div> : <div className="table-wrap"><table><thead><tr><th>SECTION</th><th>RECIPIENT / GSTIN</th><th>INVOICE NO.</th><th>DATE</th><th>HSN</th><th>TAXABLE VALUE</th><th>RATE</th><th></th></tr></thead><tbody>
          {filtered.map(x => <tr key={x.id}><td><span className="section-pill">{x.section}</span></td><td><input aria-label="Recipient name" value={x.recipient} onChange={e=>update(x.id,"recipient",e.target.value)} placeholder="Recipient"/><input className="sub-input" aria-label="GSTIN" value={x.gstin} onChange={e=>update(x.id,"gstin",e.target.value)} placeholder="GSTIN"/></td><td><input value={x.invoiceNo} onChange={e=>update(x.id,"invoiceNo",e.target.value)} placeholder="Invoice no."/></td><td><input value={x.date} onChange={e=>update(x.id,"date",e.target.value)} placeholder="DD-MM-YYYY"/></td><td><input value={x.hsn} onChange={e=>update(x.id,"hsn",e.target.value)} placeholder="HSN"/></td><td><input type="number" value={x.taxableValue} onChange={e=>update(x.id,"taxableValue",Number(e.target.value))}/></td><td><input type="number" value={x.rate} onChange={e=>update(x.id,"rate",Number(e.target.value))}/></td><td><button className="icon-btn danger" aria-label="Delete invoice" onClick={()=>setRows(old=>old.filter(y=>y.id!==x.id))}><Trash2 size={15}/></button></td></tr>)}
        </tbody></table>{!filtered.length && <div className="empty"><div className="empty-icon"><FileText size={23}/></div><b>No invoices to show</b><p>Import a PDF, Excel, CSV or JSON file, or add an invoice manually.</p><button className="btn primary" onClick={() => input.current?.click()}><UploadCloud size={16}/> Import your first file</button></div>}</div>
        <div className="panel-foot"><span>Showing {filtered.length} of {rows.length} records · Auto-saved in this browser</span><span><BadgeCheck size={14}/> Changes stay in this browser session</span></div>
      </section>
      <footer><span>Auto GSTR-1 · New independent project</span><span>Always verify figures and GSTN schema before filing.</span></footer>
    </main>
  </div>;
}