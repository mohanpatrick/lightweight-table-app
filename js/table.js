/* =========================================================================
   Shared site code: top nav bar + loadTable().
   Every page includes this file, so table behavior lives in one place.
   ========================================================================= */

// ---- Site nav: add one line here when you add a page ----------------------
const SITE_TITLE = "FF Data";
const SITE_PAGES = [
  { href: "index.html", label: "MFL ADP" },
  // { href: "page2.html", label: "Another Table" },
];

// Draw the nav bar into <nav id="site-nav"> and highlight the current page.
function renderNav() {
  const nav = document.getElementById("site-nav");
  if (!nav) return;
  const current = location.pathname.split("/").pop() || "index.html";
  nav.innerHTML =
    `<span class="brand">${SITE_TITLE}</span>` +
    SITE_PAGES.map(p =>
      `<a href="${p.href}"${p.href === current ? ' class="active"' : ""}>${p.label}</a>`
    ).join("");
}
renderNav();

/* ---------------------------------------------------------------------------
   loadTable(elementId, csvPath, options)

   elementId  id of an empty <div> where the table goes
   csvPath    RELATIVE path to the CSV (e.g. "adp_mfl.csv" or "data/x.csv"),
              or a raw.githubusercontent.com URL
   options    {
                initialSort: [{ column: "field", dir: "asc" | "desc" }],
                pageSize:    25,
                columns: {               // optional, per CSV column
                  field_name: {
                    title:    "Header text",
                    visible:  false,     // hide the column
                    frozen:   true,      // pin to the left
                    decimals: 2,         // number formatting
                    filter:   "text" | "list"   // header filter type
                  }
                }
              }
   --------------------------------------------------------------------------- */
async function loadTable(elementId, csvPath, options = {}) {
  const host = document.getElementById(elementId);

  // Toolbar above the table: search box, row count / updated time, download.
  const toolbar = document.createElement("div");
  toolbar.className = "toolbar";
  toolbar.innerHTML = `
    <input type="search" class="search" placeholder="Search all columns…" aria-label="Search all columns">
    <span class="meta">Loading…</span>
    <button type="button" class="download">Download CSV</button>`;
  host.before(toolbar);

  // Fail loudly if a CDN library didn't load.
  if (typeof Papa === "undefined" || typeof Tabulator === "undefined") {
    return showError(host, toolbar, csvPath, "PapaParse or Tabulator failed to load from the CDN.");
  }

  // Fetch the CSV ourselves (instead of Papa's download mode) so we can read
  // the Last-Modified header for the "updated" time.
  let text, lastModified;
  try {
    const res = await fetch(csvPath, { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    text = await res.text();
    lastModified = res.headers.get("Last-Modified");
  } catch (err) {
    return showError(host, toolbar, csvPath, err.message);
  }

  // Parse. "NA" is turned into blank before typing, then blanks become null.
  const parsed = Papa.parse(text, {
    header: true,
    dynamicTyping: true,
    skipEmptyLines: true,
    transform: v => (v.trim() === "NA" ? "" : v),
  });
  const fields = (parsed.meta.fields || []).filter(f => f !== "");
  if (!fields.length || !parsed.data.length) {
    const why = parsed.errors[0] ? parsed.errors[0].message : "File is empty or has no header row.";
    return showError(host, toolbar, csvPath, why);
  }
  const rows = parsed.data.map(r => {
    for (const k in r) if (r[k] === "") r[k] = null;
    return r;
  });

  // Build column definitions: numbers sort numerically and align right.
  const colOpts = options.columns || {};
  const columns = fields.map(field => {
    const o = colOpts[field] || {};
    const numeric = rows.every(r => r[field] == null || typeof r[field] === "number");
    const col = {
      title: o.title || field,
      field,
      visible: o.visible !== false,
      frozen: !!o.frozen,
      sorter: numeric ? "number" : "string",
      sorterParams: { alignEmptyValues: "bottom" },   // blanks/NA always sort last
      hozAlign: numeric ? "right" : "left",
      headerHozAlign: numeric ? "right" : "left",
    };
    if (numeric && o.decimals != null) {
      col.formatter = cell => {
        const v = cell.getValue();
        return v == null ? "" : v.toFixed(o.decimals);
      };
    }
    if (o.filter === "text") {
      col.headerFilter = "input";
      col.headerFilterPlaceholder = "Filter…";
    } else if (o.filter === "list") {
      col.headerFilter = "list";
      col.headerFilterParams = { valuesLookup: true, clearable: true, sort: "asc" };
      col.headerFilterFunc = "=";
    }
    return col;
  });
  // Frozen columns must sit at the left edge.
  columns.sort((a, b) => Number(b.frozen) - Number(a.frozen));

  const table = new Tabulator(host, {
    data: rows,
    columns,
    layout: "fitDataStretch",
    maxHeight: "75vh",                       // header stays fixed while the body scrolls
    pagination: true,
    paginationMode: "local",
    paginationSize: options.pageSize || 25,
    paginationSizeSelector: [10, 25, 50, 100, true],   // true = "All"
    paginationCounter: "rows",
    initialSort: options.initialSort || [],
    placeholder: "No matching rows",
  });

  // Row count + last-updated text.
  const meta = toolbar.querySelector(".meta");
  const updated = lastModified ? ` · updated ${new Date(lastModified).toLocaleString()}` : "";
  const setMeta = shown =>
    (meta.textContent = `${shown.toLocaleString()} of ${rows.length.toLocaleString()} rows${updated}`);
  table.on("tableBuilt", () => setMeta(rows.length));
  table.on("dataFiltered", (filters, filteredRows) => setMeta(filteredRows.length));

  // Global search across visible columns (works alongside header filters).
  const searchFields = columns.filter(c => c.visible).map(c => c.field);
  const search = toolbar.querySelector(".search");
  search.addEventListener("input", () => {
    const q = search.value.trim().toLowerCase();
    if (!q) return table.clearFilter();      // clears search only, keeps header filters
    table.setFilter(d =>
      searchFields.some(f => d[f] != null && String(d[f]).toLowerCase().includes(q))
    );
  });

  // Download the currently filtered + sorted rows.
  const base = csvPath.split("/").pop().replace(/\.csv$/i, "");
  toolbar.querySelector(".download").addEventListener("click", () =>
    table.download("csv", `${base}-filtered.csv`, {}, "active")
  );

  return table;
}

// Big red box that names the file that failed, so problems are obvious.
function showError(host, toolbar, csvPath, message) {
  toolbar.remove();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  host.innerHTML = `
    <div class="load-error" role="alert">
      <strong>Could not load data</strong>
      <p>Failed to load <code>${esc(csvPath)}</code>: ${esc(message)}</p>
      <p>Check that the file exists at that path <em>relative to this page</em>, is committed and pushed,
         and that the path doesn't start with “/”.</p>
    </div>`;
  console.error(`loadTable: failed to load ${csvPath}:`, message);
}
