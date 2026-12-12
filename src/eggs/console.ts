import { discoverEgg } from './state';

/** Console easter eggs: a banner on load plus hidden commands. Browser only; every step is guarded so it can never throw. */

export const CREDIT_TEXT = 'Built with love by Viram using Vorflux';
export const VIRAM_URL = 'https://x.com/UzuHa_NaruSuke';
export const VORFLUX_URL = 'https://vorflux.com/';

const KNIGHT = [
  '         ,....,',
  '      ,::::::<',
  '     ,::/^\\"``.',
  '    ,::/, `   e`.',
  "   ,::; |        '.",
  '   ,::|  \\___,-.  c)',
  "   ;::|     \\   '-'",
  '   ;::|      \\',
  '   ;::|   _.=`\\',
  '   `;:|.=` _.=`\\',
  "     '|_.=`   __\\",
  '     `\\_..==`` /',
  "      .'.___.-'.",
  '     /          \\',
  "    ('--......--')",
  "    /'--......--'\\",
  '    `"--......--"\'',
].join('\n');

/** Commands typed on the console: each prints chess jokes from the meme bank and marks its egg found. */
export const CONSOLE_COMMANDS: Record<string, { egg: string; lines: string[] }> = {
  bongcloud: {
    egg: 'console-bongcloud',
    lines: [
      '1.e4 e5 2.Ke2',
      'The Bongcloud. Magnus vs Hikaru, 2021, with both kings out for a walk (the Double Bongcloud).',
      'Disrespect works.',
    ],
  },
  enPassant: {
    egg: 'console-enpassant',
    lines: [
      'Holy hell.',
      'New response just dropped.',
      'Actual zombie.',
      'Knightmare fuel.',
      'Call the exorcist.',
    ],
  },
  brick: {
    egg: 'console-brick',
    lines: ['You skipped en passant.', 'The brick is on its way.'],
  },
  knook: {
    egg: 'console-knook',
    lines: ['Underpromoted to a knight?', 'The Knook is proud.'],
  },
};

function token(name: string, fallback: string): string {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  } catch {
    return fallback;
  }
}

let installed = false;

/** Prints the banner and defines window.bongcloud(), window.enPassant(), window.brick() and window.knook(). Call once at startup. */
export function installConsoleEggs(): void {
  if (installed || typeof window === 'undefined' || typeof console === 'undefined') return;
  installed = true;
  try {
    const violet = token('--cw-violet', '#7b5cff');
    const lime = token('--cw-lime', '#c6ff3d');
    const ink = token('--cw-ink', '#0e0b1f');
    console.log(`%c${KNIGHT}`, `font-family: monospace; color: ${violet}; font-weight: 700;`);
    console.log(
      `%c ${CREDIT_TEXT} `,
      `background: ${ink}; color: ${lime}; font: 700 14px ui-sans-serif, system-ui, sans-serif; padding: 6px 10px; border-radius: 999px;`,
    );
    console.log(`Viram: ${VIRAM_URL}\nVorflux: ${VORFLUX_URL}`);
    console.log('Psst. Chess players know a few commands for this console. Try the weird openings.');

    for (const [name, cmd] of Object.entries(CONSOLE_COMMANDS)) {
      Object.defineProperty(window, name, {
        configurable: true,
        enumerable: false,
        writable: true,
        value: () => {
          discoverEgg(cmd.egg);
          for (const line of cmd.lines) console.log(`%c${line}`, `color: ${violet}; font-weight: 700;`);
          return `♟ ${cmd.lines[0]}`;
        },
      });
    }
  } catch {
    /* console eggs are optional */
  }
}
