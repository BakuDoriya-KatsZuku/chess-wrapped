Stockfish.js 17.1, "lite single-threaded" WebAssembly build (about 7 MB).

These files are served as-is and run in their own Web Worker; they are not part of the app's bundled
JavaScript. The app only exchanges UCI text messages with them.

  stockfish-17.1-lite-single-03e3232.js / .wasm   the engine (from the npm package stockfish@17.1.0)
  COPYING.txt                                     GNU General Public License v3 (full text)
  AUTHORS.txt                                     Stockfish authors

Licence: GPLv3. (c) 2025 Chess.com, LLC (Stockfish.js); the Stockfish developers.
Source: https://github.com/nmrugg/stockfish.js (Stockfish.js)
        https://github.com/official-stockfish/Stockfish (Stockfish)
Corresponding source for these exact files: npm package stockfish@17.1.0 (src/ and README) and the
repository above. Update by copying the matching files from node_modules/stockfish/src and fixing
ENGINE_SCRIPT in src/analysis/engine/worker.ts.
