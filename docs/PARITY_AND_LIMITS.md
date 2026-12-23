# QueryVault — parity & limits

An original, local-first SQL studio. "PostgreSQL-style" is used descriptively
for the SQL dialect flavour only; QueryVault is **not a PostgreSQL server**,
is not affiliated with the PostgreSQL project, and copies no branding or code.

| Capability | QueryVault | Real PostgreSQL + GUI client |
|---|---|---|
| Schema explorer, diagram, DDL export | ✅ | ✅ |
| SELECT/JOIN/GROUP BY/HAVING/ORDER/LIMIT/OFFSET | ✅ | ✅ |
| DISTINCT, CTEs, UNION, subqueries | ✅ | ✅ |
| INSERT/UPDATE/DELETE + RETURNING + upsert | ✅ | ✅ |
| CREATE/ALTER/DROP TABLE, indexes, TRUNCATE | ✅ | ✅ |
| Transactions (BEGIN/COMMIT/ROLLBACK) | ✅ snapshot | ✅ full ACID |
| PK / FK / NOT NULL / type enforcement | ✅ | ✅ |
| Explain + explain-analyze (measured) | ✅ local estimate | ✅ planner-accurate |
| Saved queries, history, chart, CSV/JSON export | ✅ | ✅ |
| CSV import, seed INSERT export | ✅ | ✅ |
| Safe mode + read-only mode | ✅ | ⚠️ client-dependent |
| Window functions (ROW_NUMBER/RANK/LAG/LEAD/partition aggregates) | ✅ | ✅ |
| Expressions: arithmetic, CASE, CAST, ||, scalar library | ✅ | ✅ |
| RIGHT / FULL / CROSS JOIN, INTERSECT / EXCEPT | ✅ | ✅ |
| Views (create/replace/drop, persisted, in DDL) | ✅ | ✅ |
| UNIQUE / CHECK / DEFAULT / SERIAL | ✅ | ✅ |
| Stored procedures, triggers, extensions | ❌ | ✅ |
| Installable offline PWA | ✅ | ❌ |
| Roles, replication, concurrent users, durability | ❌ | ✅ |
| Wire protocol / connect from other tools | ❌ | ✅ |
| Works offline in one file, zero install | ✅ | ❌ |

## Complaint fixes shipped in this version

- "It's a toy SELECT-only demo" → CTEs, UNION, subqueries, HAVING, DISTINCT,
  OFFSET, scalar functions, multi-statement scripts.
- "No DDL in the editor" → CREATE/ALTER/DROP TABLE, indexes, TRUNCATE.
- "Constraints aren't enforced" → PK uniqueness, FK, NOT NULL, type checks.
- "No transactions" → BEGIN/COMMIT/ROLLBACK with real restore.
- "One accidental DELETE wipes a table" → safe-mode confirmation, read-only
  mode, undo data change.
- "Can't get data in/out" → CSV import, seed INSERT export, copy-as-JSON,
  result chart + pagination, autocomplete.
- "No arithmetic or CASE in SELECT" → full expression engine.
- "RIGHT JOIN silently behaved like INNER" → real RIGHT/FULL/CROSS joins.
- "COUNT(col) secretly counted DISTINCT; MIN of empty set was Infinity" → fixed.
- "Mobile buries the editor under the schema" → content-first + ☰ menu.
- "Import could break/exploit the app" → sanitised, capped, confirmed imports;
  CSV formula-injection defence; strict CSP.

## Honest limits

- **Not a database server**: a local teaching/prototyping engine over data in
  `localStorage`. No wire protocol, locking, durability or concurrency.
- SQL subset: window functions cover ranking/LAG/LEAD/partition aggregates
  (no frames like `ROWS BETWEEN`), CTEs are single and non-recursive, and
  there are no stored procedures or triggers. Expressions cover arithmetic,
  CASE, CAST and a scalar library, not the full PostgreSQL grammar.
- Views are stored queries re-run on read (no materialised views).
- Explain output is a local estimate; explain-analyze timing is real but the
  plan shape is simplified.
- Data lives in `localStorage`; export JSON/DDL/seed SQL for anything precious.
