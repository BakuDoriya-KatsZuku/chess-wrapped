// Streams games out of PGN text: yields { headers, text } where text is the movetext (one string).
// Works on any Readable of utf8 text (a file, or the stdout of `zstd -dc`).
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';

const HEADER_RE = /^\[(\w+)\s+"(.*)"\]\s*$/;

/**
 * Reads chunks from the stream (with back-pressure, unlike readline's async iterator, which buffers
 * without limit when the consumer is slower than a fast `zstd -dc` pipe) and yields one game at a time.
 * @param {import('node:stream').Readable} stream
 */
export async function* readGames(stream) {
  stream.setEncoding?.('utf8');
  let headers = null;
  let text = '';
  let tail = '';
  const lineOf = function* (chunk) {
    const lines = (tail + chunk).split('\n');
    tail = lines.pop() ?? '';
    yield* lines;
  };
  const pending = [];
  const handle = (raw) => {
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
    if (line.startsWith('[')) {
      const m = HEADER_RE.exec(line);
      if (!m) return;
      if (headers && text) {
        pending.push({ headers, text });
        headers = null;
        text = '';
      }
      headers ??= {};
      headers[m[1]] = m[2];
    } else if (line.trim()) {
      text += (text ? ' ' : '') + line.trim();
    }
  };
  for await (const chunk of stream) {
    for (const line of lineOf(chunk)) handle(line);
    while (pending.length) yield pending.shift();
  }
  if (tail) handle(tail);
  while (pending.length) yield pending.shift();
  if (headers && text) yield { headers, text };
}

/** Games of one .pgn or .pgn.zst file. */
export function readGamesFromFile(path) {
  if (path.endsWith('.zst')) {
    const p = spawn('zstd', ['-dc', '--long=31', path], { stdio: ['ignore', 'pipe', 'ignore'] });
    return readGames(p.stdout);
  }
  return readGames(createReadStream(path, { encoding: 'utf8' }));
}
