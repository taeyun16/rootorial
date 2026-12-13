// D1 의 내용을 SQL 덤프로 만든다. Worker(매일 백업)와 Node(되살리기 시험)가 함께 쓴다. 아무것도 들여오지 않는다.
// 덤프는 빈 SQLite·D1 에 그대로 올릴 수 있다: 모든 표 → 모든 줄 → AUTOINCREMENT 자리 → 색인·그 밖의 순서다.
// 줄은 표마다 SELECT 하나씩을 한 batch 로 읽는다. D1 의 batch 는 한 트랜잭션이라 표 사이가 어긋나지 않는다.
// 한 번에 다 읽으므로 DB 가 작을 때의 방식이다(지금 0.3 MB). 수십 MB 가 되면 D1 의 export API 로 옮긴다(docs/data-management.md 4절).

export type DumpDatabase = {
  prepare(sql: string): DumpStatement;
  batch(statements: DumpStatement[]): Promise<{ results: Record<string, unknown>[] }[]>;
};
export type DumpStatement = { all(): Promise<{ results: Record<string, unknown>[] }> };

export type DumpResult = { sql: string; tables: { name: string; rows: number }[] };

/** D1 과 SQLite 가 안에서 쓰는 표. 덤프하지 않는다(다시 만들어지거나, 만들 수 없다). */
const INTERNAL = /^(sqlite_|_cf_)/;

function identifier(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

export function sqlLiteral(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "string") return `'${value.replaceAll("'", "''")}'`;
  // BLOB: D1 은 수의 배열로, node:sqlite 는 Uint8Array 로 준다.
  const bytes = value instanceof Uint8Array ? value : value instanceof ArrayBuffer ? new Uint8Array(value) : Array.isArray(value) ? Uint8Array.from(value as number[]) : null;
  if (bytes) return `X'${[...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("")}'`;
  throw new Error(`cannot dump a value of type ${typeof value}`);
}

/** 표의 차례를, 외래 키로 가리키는 표가 앞에 오게 바꾼다. 서로 물린 표(순환)와 자기를 가리키는 표는 원래 차례대로 둔다. */
function parentsFirst(tables: { name: string; sql: string }[]): number[] {
  const indexOf = new Map(tables.map((table, index) => [table.name.toLowerCase(), index]));
  const parents = tables.map((table, index) => {
    const found = new Set<number>();
    for (const match of table.sql.matchAll(/REFERENCES\s+[`"[]?([A-Za-z_][\w$]*)/gi)) {
      const parent = indexOf.get(match[1].toLowerCase());
      if (parent !== undefined && parent !== index) found.add(parent);
    }
    return found;
  });
  const order: number[] = [];
  const state = tables.map(() => 0); // 0 아직, 1 보는 중, 2 넣음
  const visit = (index: number) => {
    if (state[index] !== 0) return; // 보는 중이면 순환이다: 끊고 원래 차례에 맡긴다.
    state[index] = 1;
    for (const parent of parents[index]) visit(parent);
    state[index] = 2;
    order.push(index);
  };
  for (const index of tables.keys()) visit(index);
  return order;
}

export async function dumpDatabase(database: DumpDatabase): Promise<DumpResult> {
  const schema = (await database.prepare("SELECT type, name, tbl_name, sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY rowid").all()).results as { type: string; name: string; tbl_name: string; sql: string }[];
  const tables = schema.filter((entry) => entry.type === "table" && !INTERNAL.test(entry.name));
  const others = schema.filter((entry) => entry.type !== "table" && !INTERNAL.test(entry.name) && !INTERNAL.test(entry.tbl_name));
  const hasSequence = schema.some((entry) => entry.name === "sqlite_sequence") || tables.some((entry) => /AUTOINCREMENT/i.test(entry.sql));

  // WITHOUT ROWID 표에는 rowid 가 없다. 그런 표는 기본 키 순서(SQLite 가 주는 순서)로 읽는다.
  const reads = tables.map((table) => database.prepare(`SELECT * FROM ${identifier(table.name)}${/WITHOUT\s+ROWID/i.test(table.sql) ? "" : " ORDER BY rowid"}`));
  if (hasSequence) reads.push(database.prepare("SELECT name, seq FROM sqlite_sequence ORDER BY name"));
  const read = reads.length > 0 ? await database.batch(reads) : [];

  const lines: string[] = ["PRAGMA defer_foreign_keys=TRUE;"];
  const counts: { name: string; rows: number }[] = [];
  // 표를 모두 만든 뒤에 줄을 넣는다. 표마다 만들고 곧바로 넣으면, 뒤에 만들어지는 표를 가리키는 줄에서
  // SQLite 가 "no such table" 로 멈춘다(defer_foreign_keys 는 어긋남을 미룰 뿐 없는 표를 봐주지 않는다).
  for (const table of tables) lines.push(`${table.sql};`);
  for (const [index, table] of tables.entries()) counts.push({ name: table.name, rows: read[index].results.length });
  // 줄은 가리키는 표(부모)의 것부터 넣는다. 되살리는 쪽이 한 트랜잭션으로 묶어 주지 않으면 문장마다 외래 키를 보기 때문이다.
  for (const index of parentsFirst(tables)) {
    const table = tables[index];
    const rows = read[index].results;
    for (const row of rows) {
      const columns = Object.keys(row);
      lines.push(`INSERT INTO ${identifier(table.name)} (${columns.map(identifier).join(",")}) VALUES(${columns.map((column) => sqlLiteral(row[column])).join(",")});`);
    }
  }
  if (hasSequence) {
    lines.push("DELETE FROM sqlite_sequence;");
    for (const row of read[tables.length].results) {
      if (INTERNAL.test(String(row.name))) continue;
      lines.push(`INSERT INTO sqlite_sequence (name,seq) VALUES(${sqlLiteral(row.name)},${sqlLiteral(row.seq)});`);
    }
  }
  for (const entry of others) lines.push(`${entry.sql};`);
  return { sql: `${lines.join("\n")}\n`, tables: counts };
}
