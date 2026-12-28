/**
 * The exploded engine's notes (the user's choice of 2026-11-15, "Épure Aplomb"): each a true figure
 * in the page's own words (index.html), pinned by the scene on its part with a brass dot and a
 * hairline. Only the configured powertrain's notes show, and only while the parts are apart. Each
 * label opens away from the others' middle, unless it would run off the screen or under the
 * journey's side panel; then it opens the other way. A label that has no room on either side, or that would cover one
 * placed before it (the notes are in order of importance), waits hidden, and on a phone one that would lie under the low
 * bar or over the line of the chapters. The words stay in the DOM for screen readers, which hear those of this car alone.
 */
const MARGIN = 8; // px kept between a label and the screen's edge or the panel

export class EngineNotes {
  #root;
  #panel;
  #chapters;
  #notes;
  #shown = null;
  #right = Number.POSITIVE_INFINITY; // the labels' right limit: the screen's edge, or the side panel's
  #ceiling = Number.NEGATIVE_INFINITY; // the labels' upper limit: the line of the chapters, where it lies across the screen
  #floor = Number.POSITIVE_INFINITY; // the labels' lower limit: the top of the low bar, where there is one

  /**
   * `panel`: the energy chapter's panel, whose left edge bounds the labels when it stands at the side, or its low bar's top;
   * `chapters`: the plumb line
   */
  constructor(root, { panel = null, chapters = null } = {}) {
    this.#root = root;
    this.#panel = panel;
    this.#chapters = chapters;
    this.#notes = [...root.querySelectorAll('[data-part]')].map((element) => ({
      element,
      part: element.dataset.part,
      energy: element.dataset.energy ?? '',
      version: element.dataset.version ?? '',
      x: Number.NaN,
      y: Number.NaN,
      side: '',
      width: 0,
      height: 0,
      on: false,
      isHeard: null, // whether a screen reader finds it: it speaks of this car
    }));
    this.measure();
  }

  /** On resize: the room on the right (the side panel's place comes from the CSS, not the frame) */
  measure() {
    const width = this.#root.clientWidth; // the notes' layer is fixed to the window's sides, and no zoom with two fingers narrows it
    this.#right = width - MARGIN;
    const box = this.#panel?.getBoundingClientRect();
    // a side panel leaves most of the width to the car; the phone's low bar spans it, along the bottom
    if (box && box.width > 0 && box.width < width * 0.6) this.#right = Math.min(this.#right, box.left - MARGIN);
    // the bar's place once it is there (its panel still slides in); beside the car the choices have no box of their own
    const bar = this.#panel?.querySelector('.journey-dock');
    this.#floor = bar && bar.offsetHeight > 0 ? bar.offsetTop - MARGIN : Number.POSITIVE_INFINITY;
    const line = this.#chapters; // it hangs at the side of a wide screen
    this.#ceiling = line && line.offsetWidth > line.offsetHeight ? line.offsetTop + line.offsetHeight + MARGIN : Number.NEGATIVE_INFINITY;
    for (const note of this.#notes) {
      note.width = 0;
      note.height = 0;
    }
  }

  /**
   * `shown`: the parts are apart; `powertrain`: the rig's ({ energy, version }); `place(part)`: the
   * part's point on screen in CSS pixels, or null when it is hidden or off screen
   */
  update(shown, { energy, version }, place) {
    if (shown !== this.#shown) {
      this.#shown = shown;
      this.#root.setAttribute('aria-hidden', String(!shown));
    }
    const placed = [];
    for (const note of this.#notes) {
      const isOfThisCar = note.energy === energy && (note.version === '' || note.version === version);
      if (isOfThisCar !== note.isHeard) {
        note.isHeard = isOfThisCar;
        note.element.setAttribute('aria-hidden', String(!isOfThisCar));
      }
      const at = shown && isOfThisCar ? place(note.part) : null;
      if (at && at.x < this.#right) placed.push({ note, x: Math.round(at.x), y: Math.round(at.y) });
      else this.#toggle(note, false);
    }
    const middle = placed.reduce((sum, { x }) => sum + x, 0) / Math.max(1, placed.length);
    const boxes = [];
    for (const { note, x, y } of placed) {
      const side = this.#face(note, x, x < middle ? 'left' : 'right');
      const left = side === 'right' ? x : x - note.width;
      const box = { left, right: left + note.width, top: y - note.height / 2, bottom: y + note.height / 2 };
      const covers = boxes.some((b) => b.left < box.right && box.left < b.right && b.top < box.bottom && box.top < b.bottom);
      const isCut = box.left < 0 || box.right > this.#right + MARGIN;
      // a note the layout hides (the phone keeps the essential ones) measures nothing
      if (note.width === 0 || isCut || covers || box.top < this.#ceiling || box.bottom > this.#floor) {
        this.#toggle(note, false);
        continue;
      }
      boxes.push(box);
      this.#toggle(note, true);
      if (x !== note.x || y !== note.y) {
        note.x = x;
        note.y = y;
        note.element.style.setProperty('--x', `${x}px`);
        note.element.style.setProperty('--y', `${y}px`);
      }
    }
  }

  /** Opens a label on its preferred side, or on the other if it would not fit there; returns the side */
  #face(note, x, preferred) {
    if (note.width === 0) {
      note.width = note.element.offsetWidth;
      note.height = note.element.offsetHeight;
    }
    const room = { left: x - MARGIN, right: this.#right - x };
    let side = preferred;
    const other = preferred === 'left' ? 'right' : 'left';
    if (room[side] < note.width && room[other] > room[side]) side = other;
    if (side !== note.side) {
      note.side = side;
      note.element.dataset.side = side;
    }
    return side;
  }

  #toggle(note, on) {
    if (on === note.on) return;
    note.on = on;
    note.element.classList.toggle('is-shown', on);
  }
}
