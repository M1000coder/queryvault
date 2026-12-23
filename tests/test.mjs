
import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert";
import vm from "node:vm";
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
let checks = 0; const ok = (c, m) => { assert.ok(c, m); checks++; };
// assets: exist, valid PNG, expected dimensions
function pngSize(rel) {
  const b = readFileSync(new URL(rel, import.meta.url));
  assert.deepEqual([...b.subarray(0, 8)], [137,80,78,71,13,10,26,10], rel + " not PNG");
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}
for (const f of ["../README.md","../LICENSE","../docs/PARITY_AND_LIMITS.md","../manifest.webmanifest","../sw.js","../assets/logo.svg","../assets/logo.png","../assets/hero.png","../assets/hero-art.png","../assets/social-preview.png"])
  ok(existsSync(new URL(f, import.meta.url)), "missing " + f);
assert.deepEqual(pngSize("../assets/hero.png","../assets/hero-art.png"), [1600,900]); checks++;
assert.deepEqual(pngSize("../assets/social-preview.png"), [1280,640]); checks++;
assert.deepEqual(pngSize("../assets/logo.png"), [512,512]); checks++;
ok(readme.includes("assets/hero.png"), "README must show hero image");
ok(html.includes("assets/hero-art.png") && html.includes("assets/social-preview.png"), "app must reference hero art + social preview");
ok(/Content-Security-Policy/.test(html) && html.includes("connect-src 'none'"), "strict CSP required");
ok(!/https?:\/\/(?!www\.w3\.org)/.test(html.replace(/https?:\/\/[^\s"']*example[^\s"']*/g,"")), "no external network references");
// personal-data / credential scan of shipped text files
const shipped = html + readme + readFileSync(new URL("../docs/PARITY_AND_LIMITS.md", import.meta.url), "utf8");
for (const pat of [new RegExp('os'+'car','i'), new RegExp('M1000'+'coder','i'), new RegExp('api[_-]?'+'key\\s*[:=]','i'), new RegExp('pass'+'w','i'), new RegExp('BEGIN [A-Z ]*'+'PRIVATE'), new RegExp('gh'+'p_[A-Za-z0-9]'), /sk-[A-Za-z0-9]{16}/])
  ok(!pat.test(shipped), "scan hit: " + pat);
// load the real app script in a DOM stub and exercise its logic
function loadApp(expose) {
  const script = html.match(/<script>([\s\S]*)<\/script>/)[1];
  const els = new Map(), store = new Map();
  const makeEl = () => ({ value:"", innerHTML:"", textContent:"", checked:false, style:{}, dataset:{}, open:false,
    classList:{add(){},remove(){},toggle(){},contains:()=>false}, addEventListener(){},
    querySelectorAll:()=>[], querySelector:()=>null, closest:()=>null, focus(){}, select(){},
    close(){}, showModal(){}, click(){}, setSelectionRange(){}, setRangeText(){}, scrollIntoView(){} });
  const ctx = { console, performance, URL, Blob, setTimeout, clearTimeout,
    confirm:()=>true, alert:()=>{}, prompt:()=>"x",
    navigator:{ clipboard:{ writeText:async()=>{} } },
    localStorage:{ getItem:k=>store.get(k)??null, setItem:(k,v)=>store.set(k,String(v)), removeItem:k=>store.delete(k) },
    document:{ querySelector:s=>{ if(!els.has(s)) els.set(s,makeEl()); return els.get(s); },
      querySelectorAll:()=>[], addEventListener(){}, activeElement:{tagName:"BODY"}, createElement:()=>makeEl() } };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(script + "\n;globalThis.__api={" + expose + "};", ctx);
  return ctx.__api;
}

const api = loadApp("runSQL,normalizeState,csvCell,parseCSV,ddl,state:()=>state");
const q = sql => api.runSQL(sql);
ok(q("SELECT status, COUNT(*) AS n FROM orders GROUP BY status HAVING COUNT(*) > 2").rows.length === 1, "HAVING filters groups");
ok(q("SELECT DISTINCT country FROM customers").rows.length === 5, "DISTINCT");
ok(q("SELECT name FROM customers WHERE id IN (SELECT customer_id FROM orders WHERE total > 200)").rows.length === 3, "IN subquery");
ok(q("WITH paid AS (SELECT customer_id, SUM(total) AS s FROM orders WHERE status='paid' GROUP BY customer_id) SELECT customer_id FROM paid WHERE s > 100").rows.length === 2, "CTE");
ok(q("SELECT name FROM customers UNION SELECT name FROM products").rows.length === 10, "UNION dedupes");
ok(q("SELECT COUNT(DISTINCT customer_id) AS c FROM orders").rows[0][0] === 5, "COUNT DISTINCT");
ok(q("SELECT UPPER(name) AS u FROM customers WHERE country BETWEEN 'A' AND 'H' ORDER BY u LIMIT 1 OFFSET 1").rows[0][0] === "MARIE CURIE", "scalar fns + BETWEEN + OFFSET");
q("CREATE TABLE shipments (id integer PRIMARY KEY, order_id integer REFERENCES orders(id), carrier text NOT NULL)");
ok(q("INSERT INTO shipments VALUES (1,101,'DHL'),(2,102,'UPS') RETURNING id").rows.length === 2, "multi-row INSERT + RETURNING");
assert.throws(() => q("INSERT INTO shipments VALUES (1,101,'X')"), /unique/); checks++;
assert.throws(() => q("INSERT INTO shipments VALUES (3,999,'X')"), /foreign key/); checks++;
assert.throws(() => q("INSERT INTO shipments VALUES (4,101,NULL)"), /not-null/); checks++;
ok(q("INSERT INTO products (id,sku,name,price,stock) VALUES (1,'KB-01','K',139,40) ON CONFLICT DO UPDATE SET price = EXCLUDED.price RETURNING price").rows[0][0] === 139, "upsert EXCLUDED");
q("BEGIN"); q("UPDATE products SET stock = 0 WHERE sku = 'KB-01'");
ok(q("SELECT stock FROM products WHERE sku = 'KB-01'").rows[0][0] === 0, "tx sees own writes");
q("ROLLBACK");
ok(q("SELECT stock FROM products WHERE sku = 'KB-01'").rows[0][0] === 42, "ROLLBACK restores");
q("CREATE UNIQUE INDEX idx_sku ON products (sku)");
ok(api.ddl().includes("CREATE UNIQUE INDEX idx_sku"), "DDL includes indexes");
q("ALTER TABLE shipments ADD COLUMN note text");
ok(q("DELETE FROM shipments WHERE id = 2 RETURNING id").rows[0][0] === 2, "DELETE RETURNING");
ok(q("SELECT 1 FROM customers LIMIT 1; SELECT name FROM customers WHERE id = 1").rows[0][0] === "Ada Lovelace", "multi-statement");
api.state().readOnly = true;
assert.throws(() => q("DELETE FROM customers WHERE id = 1"), /read-only/); checks++;
api.state().readOnly = false;
ok(JSON.stringify(api.parseCSV('a,b\n"x,y","q""z"')) === '[["a","b"],["x,y","q\\"z"]]', "CSV parser handles quotes");
ok(api.csvCell("=1+1").startsWith("\"'="), "CSV formula injection neutralised");
const bad = api.normalizeState({ tables:{ "ok_table":{columns:[["id","integer","pk"]],rows:[[1]]},
  "bad;name":{columns:[["id","integer",""]],rows:[]} }, saved:"nope" });
ok(Object.keys(bad.tables).join() === "ok_table" && Array.isArray(bad.saved), "import sanitised");
for (const s of ["Explain analyze","btnChart","safeMode","readOnly","Import CSV","Export data as INSERTs","suggest"])
  ok(html.includes(s), "missing feature marker: " + s);

// --- v2 engine: expressions, windows, joins, views, constraints ---
ok(q("SELECT price * stock AS v FROM products WHERE sku='KB-01'").rows[0][0] === 139*42, "arithmetic in SELECT");
ok(q("SELECT (price + 10) / 2 AS v FROM products WHERE id=1").rows[0][0] === 74.5, "parenthesised arithmetic");
ok(q("SELECT CASE WHEN stock < 20 THEN 'low' ELSE 'ok' END AS lvl FROM products WHERE id=4").rows[0][0] === "low", "CASE WHEN");
ok(q("SELECT name || ' (' || country || ')' AS label FROM customers WHERE id=1").rows[0][0] === "Ada Lovelace (GB)", "string concat ||");
ok(q("SELECT CAST(price AS integer) AS p FROM products WHERE id=1").rows[0][0] === 139, "CAST");
ok(q("SELECT CONCAT(UPPER(sku), '-', LENGTH(name)) AS x FROM products WHERE id=1").rows[0][0].startsWith("KB-01-"), "scalar functions compose");
ok(q("SELECT 1 + 2 * 3 AS seven").rows[0][0] === 7, "SELECT without FROM");
ok(q("SELECT COUNT(country) AS n FROM customers").rows[0][0] === 5, "COUNT(col) counts rows");
q("INSERT INTO customers VALUES (6,'Test Person','t@example.com','GB','2026-01-01')");
ok(q("SELECT COUNT(country) AS n FROM customers").rows[0][0] === 6, "COUNT(col) is not DISTINCT (regression)");
ok(q("SELECT COUNT(DISTINCT country) AS n FROM customers").rows[0][0] === 5, "COUNT(DISTINCT) still distinct");
q("DELETE FROM customers WHERE id=6");
ok(q("SELECT SUM(qty * unit_price) AS s FROM order_items").rows[0][0] > 0, "SUM over expression");
ok(q("SELECT MIN(price) AS m FROM products WHERE price > 10000").rows[0][0] === null, "MIN of empty set is NULL (regression)");
const win = q("SELECT name, ROW_NUMBER() OVER (ORDER BY price DESC) AS rn, RANK() OVER (ORDER BY price DESC) AS rk FROM products");
ok(win.rows.find(r => r[0] === "27-inch monitor")[1] === 1, "ROW_NUMBER window");
const part = q("SELECT status, total, SUM(total) OVER (PARTITION BY status) AS status_total FROM orders WHERE status='paid'");
ok(part.rows.every(r => r[2] === part.rows[0][2]) && part.rows.length >= 2, "window SUM partition");
const lag = q("SELECT id, LAG(total) OVER (ORDER BY id) AS prev FROM orders ORDER BY id");
ok(lag.rows[0][1] === null && lag.rows[1][1] === 478, "LAG window");
q("INSERT INTO customers VALUES (7,'No Orders','n@example.com','FR','2026-01-02')");
const right = q("SELECT c.name FROM customers c RIGHT JOIN orders o ON o.customer_id = c.id");
ok(right.rows.length === 6, "RIGHT JOIN keeps all orders");
const full = q("SELECT c.name, o.id FROM customers c FULL JOIN orders o ON o.customer_id = c.id");
ok(full.rows.some(r => r[0] === "No Orders" && r[1] === null), "FULL JOIN keeps unmatched left rows");
q("DELETE FROM customers WHERE id=7");
ok(q("SELECT COUNT(*) AS n FROM customers CROSS JOIN products").rows[0][0] === 25, "CROSS JOIN");
ok(q("SELECT country FROM customers INTERSECT SELECT country FROM customers WHERE country='FR'").rows.length === 1, "INTERSECT");
ok(q("SELECT country FROM customers EXCEPT SELECT country FROM customers WHERE country='FR'").rows.length === 4, "EXCEPT");
q("CREATE VIEW paid_orders AS SELECT * FROM orders WHERE status='paid'");
ok(q("SELECT COUNT(*) AS n FROM paid_orders").rows[0][0] === 3, "CREATE VIEW + query view");
ok(api.ddl().includes("CREATE VIEW paid_orders"), "DDL includes views");
assert.throws(() => q("INSERT INTO paid_orders VALUES (1,1,'paid',1,'2026-01-01')"), /view/); checks++;
q("CREATE OR REPLACE VIEW paid_orders AS SELECT id, total FROM orders WHERE status='paid'");
ok(q("SELECT SUM(total) AS s FROM paid_orders").rows[0][0] === 478+59+278, "CREATE OR REPLACE VIEW");
q("DROP VIEW paid_orders");
assert.throws(() => q("SELECT * FROM paid_orders"), /does not exist/); checks++;
q("CREATE TABLE tags (id serial PRIMARY KEY, label text UNIQUE, qty integer DEFAULT 5 CHECK (qty > 0))");
const ins = q("INSERT INTO tags (label) VALUES ('a') RETURNING id, qty");
ok(ins.rows[0][0] === 1 && ins.rows[0][1] === 5, "SERIAL auto-increment + DEFAULT");
ok(q("INSERT INTO tags (label) VALUES ('b') RETURNING id").rows[0][0] === 2, "SERIAL increments");
assert.throws(() => q("INSERT INTO tags (label) VALUES ('a')"), /unique/); checks++;
assert.throws(() => q("INSERT INTO tags (label, qty) VALUES ('c', -1)"), /check/); checks++;
ok(api.ddl().includes("UNIQUE") && api.ddl().includes("CHECK"), "DDL includes unique/check");
ok(q("SELECT name FROM products ORDER BY 2 DESC LIMIT 1").rows.length === 1, "ORDER BY ordinal");
for (const s of ["computeWindow","CREATE VIEW","RIGHT JOIN","btnNav","manifest.webmanifest","serviceWorker"])
  ok(html.includes(s), "missing v2 marker: " + s);
const manifest = JSON.parse(readFileSync(new URL("../manifest.webmanifest", import.meta.url), "utf8"));
ok(manifest.display === "standalone", "PWA manifest valid");
console.log("QueryVault: " + checks + " checks passed (" + html.length + " bytes)");
