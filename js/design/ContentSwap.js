/**
 * Contents that take each other's place in an element, never at once (the user's rule of 2026-12-23): the
 * old one fades out, the new one fades in where it stood, a quarter of a second in all. Nothing moves, so
 * it is the same with less movement asked for. A tap never waits for it: of the contents asked for
 * meanwhile, the last one is written.
 */
const LEAVE = Object.freeze({ duration: 90, easing: 'ease-in', fill: 'forwards' });
const ARRIVE = Object.freeze({ duration: 140, easing: 'ease-out' });

export class ContentSwap {
  #node;
  #wanted = null; // the content asked for last: its name, and what writes it
  #leaving = false;

  constructor(node) {
    this.#node = node;
  }

  /** The old content is still seen, the new one on its way */
  get leaving() {
    return this.#leaving;
  }

  /**
   * Shows the content `name`, which `write(node)` puts in place (by default its name, as text): at once
   * the first time, then after the one before has faded out
   */
  show(name, write = (node) => { node.textContent = name; }) {
    if (name === this.#wanted?.name) return;
    const first = this.#wanted === null;
    this.#wanted = { name, write };
    if (first) write(this.#node);
    else if (!this.#leaving) void this.#replace();
  }

  /** The content `name` got there another way (a price that rolled to it) */
  nowShows(name) {
    this.#wanted = { name, write: null };
  }

  async #replace() {
    this.#leaving = true;
    const leaving = this.#node.animate({ opacity: [getComputedStyle(this.#node).opacity, 0] }, LEAVE);
    // a fade cut short still leaves the right content
    await leaving.finished.catch(() => null);
    this.#leaving = false;
    try {
      this.#wanted.write?.(this.#node); // nothing to write when it got there another way meanwhile
    } finally {
      // whatever happens to the writing, what is there is seen: the whole page fades through here (main.js)
      this.#node.animate({ opacity: [0, 1] }, ARRIVE);
      leaving.cancel();
    }
  }
}
