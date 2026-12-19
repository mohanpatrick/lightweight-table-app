# lightweight-table-app

Static site that shows CSV files as sortable, filterable, paginated tables.
Plain HTML/CSS/JS with PapaParse + Tabulator from a CDN. No build step.

Live at: https://mohanpatrick.github.io/lightweight-table-app/

## File tree

```
.
├── .nojekyll        # empty; stops GitHub Pages from running Jekyll
├── index.html       # MFL ADP page
├── adp_mfl.csv      # data (already in the repo)
├── css/
│   └── style.css    # shared styles
└── js/
    └── table.js     # shared nav + loadTable()
```

## Turn on GitHub Pages

1. Commit and push these files to `main` (alongside `adp_mfl.csv`).
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, pick **Deploy from a branch**, then **main** and **/ (root)**. Save.
4. After about a minute the site is live at the URL above. Every push redeploys it.

## Add a table page

1. Copy `index.html` to `new-page.html`.
2. In the copy, change the `<title>`, the `<h1>`, the CSV path in `loadTable(...)` and the `columns` settings.
   Leave out `columns` entirely to show every column with its CSV name.
3. Add `{ href: "new-page.html", label: "New Page" }` to `SITE_PAGES` at the top of `js/table.js`.

## Column options (`loadTable` → `options.columns`)

| key        | effect                                  |
|------------|-----------------------------------------|
| `title`    | header text                             |
| `visible`  | `false` hides the column                |
| `frozen`   | `true` pins it to the left              |
| `decimals` | number of decimal places                |
| `filter`   | `"text"` (type to filter) or `"list"` (dropdown) |

## Notes

- Paths are relative (`adp_mfl.csv`, not `/adp_mfl.csv`) because the site lives under `/lightweight-table-app/`.
- "Updated" time comes from the server's Last-Modified header, so it shows when the site last deployed.
- `NA` and blank cells are treated as empty and always sort last.
- Don't point `loadTable` at GitHub Release asset URLs; browsers block them (no CORS headers).
