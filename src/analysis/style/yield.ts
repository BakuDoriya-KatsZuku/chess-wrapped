/**
 * Cooperative yielding for loops that replay many games on the main thread: call the returned
 * function after each unit of work; it hands control back to the browser once the time budget is used.
 */
export function makeYielder(budgetMs = 12): () => Promise<void> {
  let last = performance.now();
  return async () => {
    if (performance.now() - last < budgetMs) return;
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    last = performance.now();
  };
}
