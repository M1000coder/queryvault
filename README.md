# QueryVault

![QueryVault hero](assets/hero.png)

**Your queries, vaulted locally.** A local-first SQL studio with a **real
in-browser SQL engine** — joins, CTEs, subqueries, transactions, constraints
and DDL export — in **one HTML file**. No server to install, no account, no
tracking. Prototype a schema, teach SQL, or rehearse a migration offline,
then export DDL + seed INSERTs to run on a real database.

![QueryVault logo](assets/logo.png)

## Why QueryVault

Learning or prototyping SQL usually means installing a server, creating
users, and remembering connection strings. QueryVault skips all of that: open
the file and query. Unlike a fake demo, the engine actually parses and runs
your SQL against the data, enforces primary/foreign keys, and rolls back
transactions — so what you practise here transfers.

## Quick start (30 seconds)

1. Download or clone this repository.
2. Open `index.html` in any modern browser (double-click works).
3. Click a table to browse it, or write SQL and press **Ctrl/⌘+Enter**.
   Try the *CTE + HAVING* example, chart the result, then export DDL.

```sql
WITH paid AS (
  SELECT customer_id, SUM(total) AS spent
  FROM orders WHERE status = 'paid'
  GROUP BY customer_id
)
SELECT customer_id, spent FROM paid
WHERE spent > 100 ORDER BY spent DESC;
```

## The SQL engine

- **SELECT**: `DISTINCT`, `WHERE` (`AND/OR`, `LIKE/ILIKE`, `NOT LIKE`,
  `IN/NOT IN`, `BETWEEN`, `IS NULL`), **subqueries** (`IN (SELECT …)`,
  scalar comparisons), `JOIN` / `LEFT` / `RIGHT` / `FULL` / `CROSS JOIN`
  (multi-table), `GROUP BY` with `COUNT/SUM/AVG/MIN/MAX` (incl.
  `COUNT(DISTINCT …)` and aggregates over expressions like
  `SUM(qty * unit_price)`), **`HAVING`**, `ORDER BY` (incl. ordinals),
  `LIMIT` / `OFFSET`, and `SELECT` without `FROM`
- **Expressions everywhere**: arithmetic (`price * stock`), `||` concat,
  `CASE WHEN … THEN … ELSE … END`, `CAST(x AS integer)`, and scalar
  functions (`UPPER/LOWER/LENGTH/ROUND/ABS/COALESCE/CONCAT/SUBSTRING/
  REPLACE/TRIM/NULLIF/GREATEST/LEAST/CURRENT_DATE/CURRENT_TIMESTAMP`…)
- **Window functions**: `ROW_NUMBER()`, `RANK()`, `DENSE_RANK()`, `LAG()`,
  `LEAD()` and `SUM/COUNT/AVG/MIN/MAX(…) OVER (PARTITION BY … ORDER BY …)`
- **CTEs** (`WITH … AS (…)`), **`UNION` / `UNION ALL` / `INTERSECT` / `EXCEPT`**,
  and **views** (`CREATE [OR REPLACE] VIEW … AS SELECT …`, `DROP VIEW`) that
  persist, can be queried/joined, and export in the DDL
- **DML**: multi-row `INSERT` (with or without column list), `UPDATE`
  (incl. arithmetic), `DELETE` — all with **`RETURNING`**, plus
  **`ON CONFLICT DO NOTHING / DO UPDATE SET … EXCLUDED.col`** upserts
- **DDL in the editor**: `CREATE TABLE` (PK, `REFERENCES`, `NOT NULL`,
  `UNIQUE`, `DEFAULT`, `CHECK (…)`, `SERIAL` auto-increment),
  `DROP TABLE`, `ALTER TABLE ADD/DROP COLUMN`, `RENAME TO`,
  `CREATE [UNIQUE] INDEX`, `DROP INDEX`, `TRUNCATE`
- **Transactions**: `BEGIN` / `COMMIT` / `ROLLBACK` with real snapshot restore
- **Constraints enforced**: primary-key + unique uniqueness, NOT NULL,
  foreign keys, CHECK expressions, defaults and serial sequences,
  integer/numeric type checks — with database-flavoured error messages
- **Multiple statements** separated by `;` run in order

## The studio

- Schema explorer with PK/FK badges, types and row counts; schema diagram
  with relationships, browse and drop
- Editor with line numbers, Tab indent, formatter, **autocomplete**
  suggestions for tables/columns/keywords, examples library
- **Explain plan** and **Explain analyze** (actually runs the query and
  reports measured rows/time and defined indexes)
- Results: pagination (50/page), NULL/number rendering, **bar chart** of any
  numeric column, CSV export, **copy as JSON**, timing, affected-row counts
- Saved queries, run history (50), **undo data change** (Ctrl/⌘+Z)
- **Safe mode**: unfiltered `UPDATE`/`DELETE` asks before running;
  **read-only mode** blocks mutations entirely
- **CSV import** as a new table (quoted-field aware, type inference),
  versioned JSON export wrapper (older plain exports still import),
  **installable PWA** (`manifest.webmanifest` + `sw.js` offline shell over
  http(s); direct file use still works), mobile content-first layout with
  a ☰ Menu toggle,
  **seed export** as `INSERT` statements, DDL export with indexes,
  JSON workspace import/export (sanitised, size-capped)

## Architecture

State is `{tables, saved, history, sql, indexes, readOnly}` in
`localStorage` under `queryvault.v1`. The engine tokenises a deliberate SQL
subset, materialises rows as objects, and applies joins/filters/aggregation
in memory. It is honest about being a local engine — see the limits doc —
but everything it claims to run, it really runs; the test suite proves it.

## Security & privacy

- **Local-first by construction:** no network calls, no analytics, no cookies, no account. A strict Content-Security-Policy (`connect-src 'none'`) is baked into the page.
- **Untrusted input is sanitised:** imported JSON (and anything found in `localStorage`) passes through a normaliser that whitelists enums, validates ids/colours/dates, caps sizes and drops unknown fields — a crafted export cannot inject markup or script.
- **CSV exports neutralise spreadsheet formulas** (cells starting with `=`, `+`, `-`, `@` are quoted defensively).
- All user text is HTML-escaped before rendering; links in previews only allow `http(s)`.
- Your data lives in `localStorage` (~5 MB typical quota). If storage fills up the app warns you — export a JSON backup regularly. Clearing browser site data deletes the workspace.

## Testing

```bash
node tests/test.mjs
```

Dependency-free: the suite loads the real app script in a DOM stub and exercises the actual logic (not just string matching), checks every asset exists and is a valid PNG with the right dimensions, and scans the shipped files for personal data / credential patterns.

## Parity & honest limits

See [docs/PARITY_AND_LIMITS.md](docs/PARITY_AND_LIMITS.md) for a capability-by-capability comparison with the hosted category leaders, the complaint fixes shipped in this version, and what this tool deliberately does not do.

## Contributing

Issues and pull requests welcome. Keep the constraints: one self-contained `index.html`, no build step, no dependencies, no network, original branding only. Add a test for every behaviour change.

## Licence

MIT — free to use, modify and redistribute. See [LICENSE](LICENSE).
