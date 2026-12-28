/** A file read while the visitor is in the story: a connection lost for a moment (a lift, a tunnel) gets it more tries. */
const WAITS_MS = Object.freeze([1500, 6000, 20_000, 60_000]); // a cut lasts for seconds more often than for minutes

/**
 * What `read()` resolves with, tried again after each wait and once the browser is online. `stopped()`: nobody needs it any more (the
 * page went on without its scene): it is not asked for, be it for the first time, and this rejects
 */
export async function readThroughCuts(read, stopped) {
  const readIfNeeded = () => {
    if (stopped()) throw new Error('nobody waits for this file any more');
    return read();
  };
  for (const wait of WAITS_MS) {
    try {
      return await readIfNeeded();
    } catch (error) {
      if (stopped()) throw error;
      console.warn('[drift] a file did not come, one more try:', error);
    }
    await new Promise((resolve) => { setTimeout(resolve, wait); });
    if (navigator.onLine === false) await new Promise((resolve) => { window.addEventListener('online', resolve, { once: true }); });
  }
  return readIfNeeded();
}
