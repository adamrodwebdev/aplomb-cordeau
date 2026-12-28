/**
 * The text before the reader's eyes, once the story has left the window (StoryPlace). A window of another shape wraps its lines
 * elsewhere, and the story above it has another length: the first text under the header is held, and put back there.
 */
export class ReadingPlace {
  #texts;
  #header;
  #held = null; // { text, read, below }

  /** `texts`: the elements that hold the words, in the page's order; `header`: what lies over the top of the window */
  constructor(texts, header) {
    this.#texts = texts;
    this.#header = header;
  }

  /** Holds the first text under the header: the share of it that is read already, or how far below the header it starts */
  hold() {
    const line = this.#line();
    for (const text of this.#texts) {
      const { top, bottom, height } = text.getBoundingClientRect();
      if (height === 0 || bottom <= line) continue;
      this.#held = { text, read: Math.max(0, line - top) / height, below: Math.max(0, top - line) };
      return;
    }
  }

  putBack() {
    if (!this.#held) return;
    const { text, read, below } = this.#held;
    const { top, height } = text.getBoundingClientRect();
    window.scrollBy({ top: top + read * height - below - this.#line(), behavior: 'instant' });
  }

  /** Where the page shows from, in pixels: a header that has left with the first screen covers nothing */
  #line() {
    return Math.max(0, this.#header.getBoundingClientRect().bottom);
  }
}
