/**
 * Where the visitor is in the story, in screens of it. Their scroll moves it. A screen that changes height does not (a phone turned
 * on its side, a window resized): the page then scrolls to where that place now lies. Before 2026-12-28 the same count of pixels fell
 * in another chapter. Once the story has left the window, the place is the text they are reading (`text`): browsers keep the pixels
 * there too, and a phone turned twice went from that text to the page's end, then back into the story.
 */
const A_PIXEL = 1; // the browser rounds what it is asked for: less than that is no scroll of the visitor's

export class StoryPlace {
  #measure;
  #scrollTo;
  #ends;
  #text;
  #screen;
  #place;

  /**
   * `measure()`: { scrolled, screen }, how far the page has gone into the story and the height of one screen of it, in pixels;
   * `scrollTo(pixels)`: takes the page that far into it; `ends`: the screens after which nothing of the story shows; `text`: what
   * comes then, which can `hold()` what the reader has before their eyes, and `putBack()` that
   */
  constructor({ measure, scrollTo, ends, text }) {
    this.#measure = measure;
    this.#scrollTo = scrollTo;
    this.#ends = ends;
    this.#text = text;
    const { scrolled, screen } = measure();
    this.#screen = screen;
    this.#moveTo(scrolled / screen);
  }

  /** The place now: asked for on each scroll, and each time the window changes */
  read() {
    const { scrolled, screen } = this.#measure();
    const hasNewHeight = screen !== this.#screen;
    this.#screen = screen;
    if (hasNewHeight && this.#place < this.#ends) this.#scrollTo(this.#place * screen);
    else if (hasNewHeight && this.#place >= this.#ends) {
      this.#text.putBack();
      this.#place = this.#measure().scrolled / screen;
    } else if (!(Math.abs(scrolled - this.#place * screen) <= A_PIXEL)) this.#moveTo(scrolled / screen); // also from no place at all: a page that had no height yet
    return this.#place;
  }

  #moveTo(place) {
    this.#place = place;
    if (place >= this.#ends) this.#text.hold();
  }
}
