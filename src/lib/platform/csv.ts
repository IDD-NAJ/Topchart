export function parseBulkCsv(source: string) {
  if (source.length > 100000) throw new Error("CSV must be under 100 KB");
  const rows: string[][] = [], cells: string[] = [];
  let cell = "", quoted = false;
  for (let index = 0; index <= source.length; index++) {
    const char = source[index];
    if (char === '"') {
      if (quoted && source[index + 1] === '"') { cell += '"'; index++; } else quoted = !quoted;
    } else if (!quoted && (char === "," || char === "\n" || char === undefined)) {
      cells.push(cell.replace(/\r$/, "").trim()); cell = "";
      if (char !== ",") { if (cells.some(Boolean)) rows.push(cells.splice(0)); else cells.splice(0); }
    } else if (char !== undefined) cell += char;
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted field");
  const headers = rows.shift();
  if (!headers || headers.join(",") !== "table,id,field,value") throw new Error("Use the CSV headers: table,id,field,value");
  if (!rows.length || rows.length > 100 || rows.some(row => row.length !== 4)) throw new Error("Upload 1–100 rows with four columns each");
  return rows.map(([table,id,field,value]) => ({ table,id,field,value }));
}
