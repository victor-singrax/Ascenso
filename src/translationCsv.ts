export function writeCsv(rows: string[][]) {
  return "\uFEFF" + rows.map(row => row.map(value =>
    '"' + value.replaceAll('"', '""') + '"').join(",")).join("\r\n") + "\r\n";
}

export function readCsv(raw: string) {
  const text = raw.replace(/^\uFEFF/, "");
  const separator = /^[^\r\n]*;/.test(text) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let closed = false;
  function finishField() {
    row.push(field);
    field = "";
    closed = false;
  }
  function finishRow() {
    finishField();
    if (row.some(value => value !== "")) rows.push(row);
    row = [];
  }
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (char === separator) {
      finishField();
    } else if (char === "\n" || char === "\r") {
      finishRow();
      if (char === "\r" && text[i + 1] === "\n") i++;
    } else if (char === '"' && !field && !closed) {
      quoted = true;
    } else {
      if (closed || char === '"') throw Error("Malformed CSV");
      field += char;
    }
  }
  if (quoted) throw Error("Unclosed CSV field");
  finishRow();
  return rows;
}
