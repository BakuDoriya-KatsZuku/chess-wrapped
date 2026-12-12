/**
 * Pauses the story while a reveal or the credits page is open, using the story's own Space shortcut,
 * so the story shell needs no extra hook. Calls are reference counted and toggles are always paired
 * (safe under React StrictMode's mount, unmount, mount).
 */
let owners = 0;
let pausedByUs = false;
const isPaused = () => document.querySelector('.cw-progress.is-paused') != null;
const toggle = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));

/** Pauses the story (if it is running). Returns a function that resumes it once every holder has released. */
export function holdStory(): () => void {
  if (typeof document === 'undefined') return () => {};
  if (owners === 0 && !isPaused()) {
    toggle();
    pausedByUs = true;
  }
  owners += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    owners -= 1;
    if (owners === 0 && pausedByUs) {
      pausedByUs = false;
      toggle();
    }
  };
}
