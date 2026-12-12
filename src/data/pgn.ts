export interface ParsedPgn {
  headers: Record<string, string>;
  /** SAN moves without check marks or annotations. */
  moves: string[];
  /** Clock after each ply in seconds, or null when the ply has no clock comment. */
  clocks: (number | null)[];
}

const HEADER_RE = /^\[(\w+)\s+"(.*)"\]\s*$/;
const CLK_RE = /\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/;
const RESULT_RE = /^(1-0|0-1|1\/2-1\/2|\*)$/;

export function parseClock(text: string): number | null {
  const m = CLK_RE.exec(text);
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

/** Small PGN parser for one game: headers, SAN moves, and %clk comments. */
export function parsePgn(pgn: string): ParsedPgn {
  const headers: Record<string, string> = {};
  const lines = pgn.split(/\r?\n/);
  let i = 0;
  for (; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      if (Object.keys(headers).length > 0) break;
      continue;
    }
    const m = HEADER_RE.exec(line);
    if (!m) break;
    headers[m[1]] = m[2];
  }
  const text = lines.slice(i).join(' ');
  const moves: string[] = [];
  const clocks: (number | null)[] = [];
  let pos = 0;
  while (pos < text.length) {
    const ch = text[pos];
    if (ch === '{') {
      const end = text.indexOf('}', pos);
      const comment = text.slice(pos + 1, end === -1 ? text.length : end);
      if (moves.length > 0 && clocks[moves.length - 1] == null) {
        clocks[moves.length - 1] = parseClock(comment);
      }
      pos = end === -1 ? text.length : end + 1;
      continue;
    }
    if (ch === '(') {
      // Skip variations, nested.
      let depth = 0;
      for (; pos < text.length; pos++) {
        if (text[pos] === '(') depth++;
        else if (text[pos] === ')' && --depth === 0) break;
      }
      pos++;
      continue;
    }
    if (/\s/.test(ch)) {
      pos++;
      continue;
    }
    let end = pos;
    while (end < text.length && !/[\s{(]/.test(text[end])) end++;
    const token = text.slice(pos, end);
    pos = end;
    if (RESULT_RE.test(token) || /^\d+\.+$/.test(token) || token.startsWith('$')) continue;
    const san = token.replace(/^\d+\.+/, '').replace(/[+#!?]+$/g, '').replace(/[+#]/g, '');
    if (!san) continue;
    moves.push(san);
    clocks.push(null);
  }
  return { headers, moves, clocks };
}

/** Parses "2026.11.03" + "15:15:10" (UTC) to ms. */
export function pgnUtcToMs(date?: string, time?: string): number | null {
  if (!date || !time) return null;
  const d = date.split('.').map(Number);
  const t = time.split(':').map(Number);
  if (d.length !== 3 || t.length < 2 || d.some(Number.isNaN) || t.some(Number.isNaN)) return null;
  return Date.UTC(d[0], d[1] - 1, d[2], t[0], t[1], t[2] ?? 0);
}
