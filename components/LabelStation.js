"use client";

import { useState, useEffect, useRef, useCallback } from "react";

const STORAGE_KEY = "bd_user_products_v2";
const PAGE_SIZE = 200;

export default function LabelStation({ seedProducts }) {
  const [products, setProducts] = useState([]);
  const [userAdded, setUserAdded] = useState([]);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [previewProduct, setPreviewProduct] = useState(null);
  const [form, setForm] = useState({
    type: "", name: "", color: "", ccode: "", sku: "", upc: "", size: "",
  });
  const [formErr, setFormErr] = useState("");
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);
  const printRef = useRef(null);

  // === LABEL SIZE ===
  const [labelSize, setLabelSize] = useState("1.75x1.5");

  // === SCANNER STATE ===
  const [scanMode, setScanMode] = useState(false);
  const [scanInput, setScanInput] = useState("");
  const [scanHistory, setScanHistory] = useState([]);
  const scanRef = useRef(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setUserAdded(JSON.parse(stored));
    } catch (_) {}
  }, []);

  useEffect(() => {
    setProducts([...userAdded, ...seedProducts]);
  }, [seedProducts, userAdded]);

  const productTypes = Array.from(
    new Set(products.map((p) => p.type).filter(Boolean))
  ).sort();

  const filtered = products.filter((p) => {
    if (typeFilter && p.type !== typeFilter) return false;
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      (p.sku || "").toLowerCase().includes(q) ||
      (p.color || "").toLowerCase().includes(q) ||
      (p.upc || "").includes(q) ||
      (p.size || "").toLowerCase().includes(q) ||
      (p.name || "").toLowerCase().includes(q) ||
      (p.type || "").toLowerCase().includes(q)
    );
  });

  const pageProducts = filtered.slice(0, (page + 1) * PAGE_SIZE);
  const hasMore = pageProducts.length < filtered.length;

  function showToast(msg) {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2500);
  }

  function colorDisplay(p) {
    if (!p.color) return "";
    if (p.ccode) return p.color + " (#" + p.ccode + ")";
    return p.color;
  }

  // =========================================================
  // BARCODE — bars only. UPC number is a separate element.
  // =========================================================
  function renderBarcode(svgEl, upc) {
    if (!svgEl || !upc || typeof window === "undefined" || !window.JsBarcode) return;
    try {
      window.JsBarcode(svgEl, upc, {
        format: "UPC", width: 1.4, height: 60,
        fontSize: 0, margin: 0, textMargin: 0, displayValue: false,
      });
    } catch (_) {
      try {
        window.JsBarcode(svgEl, upc, {
          format: "CODE128", width: 1, height: 60,
          fontSize: 0, margin: 0, displayValue: false,
        });
      } catch (__) {}
    }
  }

  function buildLabelDOM(p) {
    const lbl = document.createElement("div");
    lbl.className = "bd-label" + (labelSize === "1.5x1.5" ? " sz-square" : "");
    lbl.innerHTML =
      '<div class="l-type">' + esc(p.type || "") + "</div>" +
      '<div class="l-meta">' +
        '<div class="left">' +
          '<span class="lab">STYLE:</span>' +
          '<span class="val">SKU: ' + esc(p.sku || "") + "</span>" +
        "</div>" +
        '<div class="right">' +
          '<span class="lab">COLOR:</span>' +
          '<span class="val">' + esc(colorDisplay(p)) + "</span>" +
        "</div>" +
      "</div>" +
      '<div class="l-barcode"><svg></svg></div>' +
      '<div class="l-upc">' + esc(p.upc || "") + "</div>" +
      '<div class="l-size">' + esc(p.size || "") + "</div>" +
      '<div class="l-name">' + esc(p.name || "") + "</div>";
    return lbl;
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function printLabels(list) {
    if (!printRef.current || !list.length) return;
    const zone = printRef.current;
    zone.innerHTML = "";
    list.forEach((p) => {
      const lbl = buildLabelDOM(p);
      zone.appendChild(lbl);
      renderBarcode(lbl.querySelector(".l-barcode svg"), p.upc);
    });
    setTimeout(() => window.print(), 200);
  }

  // =========================================================
  // SCANNER — auto-lookup + auto-print on scan
  // Scanner acts like a keyboard: types digits fast, sends Enter.
  // =========================================================
  function handleScan(rawInput) {
    const upc = rawInput.replace(/\D/g, "").trim();
    if (!upc) return;

    // Look up by UPC
    const match = products.find((p) => p.upc === upc);
    const entry = {
      time: new Date().toLocaleTimeString(),
      upc,
      product: match || null,
      status: match ? "printed" : "not_found",
    };

    setScanHistory((prev) => [entry, ...prev].slice(0, 50));
    setScanInput("");

    if (match) {
      showToast("Printing: " + match.sku + " — " + (match.color || match.type));
      // Small delay so toast shows before print dialog
      setTimeout(() => printLabels([match]), 300);
    } else {
      showToast("No product found for UPC: " + upc);
    }

    // Re-focus scanner input
    setTimeout(() => {
      if (scanRef.current) scanRef.current.focus();
    }, 400);
  }

  function handleScanKeyDown(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      handleScan(scanInput);
    }
  }

  // Auto-focus scanner input when scan mode is turned on
  useEffect(() => {
    if (scanMode && scanRef.current) {
      scanRef.current.focus();
    }
  }, [scanMode]);

  // Add product
  function handleAdd() {
    setFormErr("");
    const sku = form.sku.trim();
    const upc = form.upc.trim();
    if (!sku) return setFormErr("SKU is required.");
    if (!/^\d{12}$/.test(upc))
      return setFormErr("UPC must be exactly 12 digits.");
    if (products.some((p) => p.upc === upc))
      return setFormErr("That UPC already exists in the database.");
    if (products.some((p) => p.sku === sku))
      return setFormErr("That SKU already exists in the database.");

    const rec = {
      type: form.type.trim() || "OTHER",
      name: form.name.trim(),
      color: form.color.trim(),
      ccode: form.ccode.trim(),
      sku, upc,
      size: form.size.trim(),
    };

    const updated = [rec, ...userAdded];
    setUserAdded(updated);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(updated)); } catch (_) {}
    setForm({ type: "", name: "", color: "", ccode: "", sku: "", upc: "", size: "" });
    setAddOpen(false);
    setQuery("");
    showToast("Added " + sku);
  }

  useEffect(() => { setPage(0); }, [query, typeFilter]);

  return (
    <>
      <div className="wrap">
        <header className="top">
          <div>
            <div className="brand">birddogs<span className="dot">.</span> labels</div>
            <div className="sub">warehouse label station &middot; {labelSize === "1.5x1.5" ? "1.5\u2033 \u00d7 1.5\u2033" : "1.75\u2033 \u00d7 1.5\u2033"}</div>
          </div>
          <div className="stats-row">
            <span className="stat"><strong>{products.length.toLocaleString()}</strong> products</span>
            <span className="stat"><strong>{productTypes.length}</strong> types</span>
            {userAdded.length > 0 && (
              <span className="stat"><strong>{userAdded.length}</strong> added by you</span>
            )}
            <select
              className="size-select"
              value={labelSize}
              onChange={(e) => setLabelSize(e.target.value)}
            >
              <option value="1.75x1.5">1.75″ × 1.5″</option>
              <option value="1.5x1.5">1.5″ × 1.5″</option>
            </select>
          </div>
        </header>

        {/* ===== SCAN & PRINT MODE ===== */}
        <div className="scan-toggle-row">
          <button
            className={scanMode ? "btn-scan active" : "btn-scan"}
            onClick={() => setScanMode(!scanMode)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
              <path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" />
              <path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" />
              <line x1="7" y1="12" x2="17" y2="12" />
              <line x1="7" y1="8" x2="17" y2="8" />
              <line x1="7" y1="16" x2="17" y2="16" />
            </svg>
            {scanMode ? "Scanner active" : "Scan & Print"}
          </button>
          {scanMode && (
            <span className="scan-hint">Scan any barcode — it auto-prints the label</span>
          )}
        </div>

        {scanMode && (
          <div className="scan-panel">
            <div className="scan-input-wrap">
              <input
                ref={scanRef}
                className="scan-input"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value.replace(/\D/g, ""))}
                onKeyDown={handleScanKeyDown}
                placeholder="Waiting for scan…"
                autoComplete="off"
                autoFocus
              />
              <div className="scan-ready">
                <span className="scan-dot"></span>
                Ready to scan
              </div>
            </div>

            {scanHistory.length > 0 && (
              <div className="scan-history">
                <div className="scan-history-title">
                  Recent scans
                  <button className="scan-clear" onClick={() => setScanHistory([])}>Clear</button>
                </div>
                {scanHistory.map((entry, i) => (
                  <div
                    key={i}
                    className={
                      "scan-entry " + (entry.status === "printed" ? "ok" : "fail")
                    }
                  >
                    <span className="scan-time">{entry.time}</span>
                    <span className="scan-upc">{entry.upc}</span>
                    {entry.product ? (
                      <span className="scan-info">
                        {entry.product.sku} — {entry.product.color || entry.product.type} — {entry.product.size}
                      </span>
                    ) : (
                      <span className="scan-info scan-miss">Not found in database</span>
                    )}
                    <span className={"scan-badge " + entry.status}>
                      {entry.status === "printed" ? "Printed" : "No match"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ===== TOOLBAR ===== */}
        <div className="toolbar">
          <div className="search-box">
            <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />
            </svg>
            <input value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Search SKU, color, size, UPC, or product name…" autoComplete="off" />
          </div>
          <select className="filter-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">All product types</option>
            {productTypes.map((t) => (<option key={t} value={t}>{t}</option>))}
          </select>
          <span className="count-tag">{filtered.length.toLocaleString()} shown</span>
          <button className="btn-ghost" onClick={() => {
            if (!filtered.length) return showToast("Nothing to print");
            if (filtered.length > 50 && !confirm("Print " + filtered.length + " labels?")) return;
            printLabels(filtered);
          }}>Print shown</button>
          <button className="btn-accent" onClick={() => setAddOpen(true)}>+ Add product</button>
        </div>

        {/* ===== TABLE ===== */}
        {filtered.length === 0 ? (
          <div className="table-empty">No products match that search.</div>
        ) : (
          <>
            <table className="products-table">
              <thead>
                <tr>
                  <th>Product type</th><th>Color</th><th>SKU</th><th>Size</th><th>UPC</th><th></th>
                </tr>
              </thead>
              <tbody>
                {pageProducts.map((p, i) => (
                  <tr key={p.upc + "-" + i}>
                    <td>{p.type}</td>
                    <td>{p.color || "\u2014"}{p.ccode ? ` (#${p.ccode})` : ""}</td>
                    <td className="col-sku">{p.sku}</td>
                    <td className="col-size">{p.size || "\u2014"}</td>
                    <td className="col-upc">{p.upc}</td>
                    <td className="col-actions">
                      <button className="btn-label" onClick={() => setPreviewProduct(p)}>Label</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {hasMore && (
              <div style={{ textAlign: "center", padding: "16px" }}>
                <button className="btn-ghost" onClick={() => setPage((prev) => prev + 1)}>
                  Show more ({filtered.length - pageProducts.length} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* ADD MODAL */}
      {addOpen && (
        <div className="scrim" onClick={(e) => e.target === e.currentTarget && setAddOpen(false)}>
          <div className="modal modal-wide">
            <h3>Add product to database</h3>
            <div className="modal-body">
              <div className="field full">
                <label>Product type</label>
                <input list="type-list" value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  placeholder="e.g. The 3 in 1 Khaki Shorts" />
                <datalist id="type-list">
                  {productTypes.map((t) => (<option key={t} value={t} />))}
                </datalist>
              </div>
              <div className="field">
                <label>Product name</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="The Burton Boys" />
              </div>
              <div className="field">
                <label>Color</label>
                <input value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })}
                  placeholder="Signal Navy" />
              </div>
              <div className="field">
                <label>Color code</label>
                <input value={form.ccode} onChange={(e) => setForm({ ...form, ccode: e.target.value })}
                  placeholder="313" />
              </div>
              <div className="field">
                <label>Style / SKU *</label>
                <input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  placeholder="RV-KS201-M" />
              </div>
              <div className="field">
                <label>UPC (12 digits) *</label>
                <input value={form.upc}
                  onChange={(e) => setForm({ ...form, upc: e.target.value.replace(/\D/g, "").slice(0, 12) })}
                  placeholder="840370514475" maxLength={12} />
              </div>
              <div className="field full">
                <label>Size</label>
                <input value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })}
                  placeholder='Medium - Regular 7"' />
              </div>
              <div className="form-err">{formErr}</div>
            </div>
            <div className="modal-foot">
              <button className="btn-ghost" onClick={() => { setAddOpen(false); setFormErr(""); }}>Cancel</button>
              <button className="btn-accent" onClick={handleAdd}>Save product</button>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW MODAL */}
      {previewProduct && (
        <LabelPreviewModal
          product={previewProduct}
          colorDisplay={colorDisplay}
          labelSize={labelSize}
          onClose={() => setPreviewProduct(null)}
          onPrint={(p) => { setPreviewProduct(null); setTimeout(() => printLabels([p]), 120); }}
          renderBarcode={renderBarcode}
        />
      )}

      {toast && <div className="toast">{toast}</div>}

      {/* Dynamic print page size based on label setting */}
      <style>{`
        @media print {
          @page {
            size: ${labelSize === "1.5x1.5" ? "1.5in 1.5in" : "1.75in 1.5in"};
            margin: 0;
          }
        }
      `}</style>

      <div id="print-zone" ref={printRef} />
    </>
  );
}

function LabelPreviewModal({ product, colorDisplay, labelSize, onClose, onPrint, renderBarcode }) {
  const svgRef = useRef(null);
  useEffect(() => {
    if (svgRef.current && product.upc) renderBarcode(svgRef.current, product.upc);
  }, [product, renderBarcode]);

  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 380 }}>
        <h3>Label preview</h3>
        <div className="preview-body">
          <div className="preview-label-wrap">
            <div className={"bd-label" + (labelSize === "1.5x1.5" ? " sz-square" : "")}>
              <div className="l-type">{product.type || ""}</div>
              <div className="l-meta">
                <div className="left">
                  <span className="lab">STYLE:</span>
                  <span className="val">SKU: {product.sku || ""}</span>
                </div>
                <div className="right">
                  <span className="lab">COLOR:</span>
                  <span className="val">{colorDisplay(product)}</span>
                </div>
              </div>
              <div className="l-barcode"><svg ref={svgRef}></svg></div>
              <div className="l-upc">{product.upc || ""}</div>
              <div className="l-size">{product.size || ""}</div>
              <div className="l-name">{product.name || ""}</div>
            </div>
          </div>
        </div>
        <div className="modal-foot">
          <button className="btn-ghost" onClick={onClose}>Close</button>
          <button className="btn-accent" onClick={() => onPrint(product)}>Print label</button>
        </div>
      </div>
    </div>
  );
}
