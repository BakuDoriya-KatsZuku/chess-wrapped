import './share.css';

let current: HTMLElement | null = null;
let timer = 0;

/** A small status message at the bottom of the screen. Announced to screen readers (role="status"). */
export function toast(text: string, ms = 2600) {
  if (typeof document === 'undefined') return;
  if (!current || !current.isConnected) {
    current = document.createElement('div');
    current.className = 'cw-toast';
    current.setAttribute('role', 'status');
    current.setAttribute('aria-live', 'polite');
    document.body.appendChild(current);
  }
  current.textContent = text;
  window.clearTimeout(timer);
  if (ms > 0) {
    timer = window.setTimeout(() => {
      current?.remove();
      current = null;
    }, ms);
  }
}
