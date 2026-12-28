/**
 * A strip with no control in it (the finale's summary, in the phone's low bar). While it holds more than it shows, it takes the
 * keyboard's focus under the name its markup gives it (`data-strip`), so that the arrows slide it. Where the styles lay all of it
 * out, it is a plain list again.
 */
export class SlidingStrip {
  #strip;

  constructor(strip) {
    this.#strip = strip;
  }

  start() {
    new ResizeObserver(() => this.#offer()).observe(this.#strip);
  }

  #offer() {
    const strip = this.#strip;
    if (strip.scrollWidth > strip.clientWidth + 1) {
      strip.tabIndex = 0;
      strip.setAttribute('role', 'group');
      strip.setAttribute('aria-label', strip.dataset.strip);
    } else {
      for (const name of ['tabindex', 'role', 'aria-label']) strip.removeAttribute(name);
    }
  }
}
