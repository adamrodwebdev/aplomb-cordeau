/**
 * A price that rolls its digits like a counter (the tonal arc's motion set, 2026-11-16): each digit
 * a column of 0 to 9 moved by a transform (drift.css times it, 0.6 s, the last columns a little
 * later). A price with one digit more, or fewer, fades in place of the one before, as every price does
 * with less movement asked for. Screen readers read the plain price beside it; the columns are hidden
 * from them.
 */
import { ContentSwap } from './ContentSwap.js';

const DIGITS = '0123456789';
const BLANK = ' ';
// the longest price: a shorter one keeps its room on the left, so the total never moves what is beside it
const ROOM = '€000,000'.length;
const sameShape = (one, other) => one.length === other.length && [...one].every((c, k) => DIGITS.includes(c) === DIGITS.includes(other[k]) && (c === BLANK) === (other[k] === BLANK));

export class Odometer {
  #laid = ''; // the price on the columns, blanks included
  #plain;
  #wheel;
  #columns = [];
  #swap;
  #lessMovement = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(node) {
    this.#plain = Object.assign(document.createElement('span'), { className: 'visually-hidden' });
    this.#wheel = Object.assign(document.createElement('span'), { className: 'odometer' });
    this.#wheel.setAttribute('aria-hidden', 'true');
    node.replaceChildren(this.#plain, this.#wheel);
    this.#swap = new ContentSwap(this.#wheel);
  }

  /** Shows `text` (a formatted price): the same shape rolls, a new one fades in */
  show(text) {
    if (text === this.#plain.textContent) return;
    this.#plain.textContent = text;
    const laid = text.padStart(ROOM, BLANK);
    if (this.#swap.leaving || this.#lessMovement.matches || !sameShape(laid, this.#laid)) {
      this.#swap.show(laid, () => this.#build(laid));
      return;
    }
    this.#turnTo(laid);
    this.#swap.nowShows(laid);
  }

  /** Each digit's column turned to its figure */
  #turnTo(laid) {
    [...laid].forEach((c, k) => {
      if (DIGITS.includes(c)) this.#columns[k].style.transform = `translateY(${-DIGITS.indexOf(c)}em)`;
    });
    this.#laid = laid;
  }

  #build(laid) {
    this.#wheel.replaceChildren();
    this.#wheel.classList.add('is-still');
    this.#columns = [...laid].map((c) => {
      if (!DIGITS.includes(c) && c !== BLANK) {
        this.#wheel.append(Object.assign(document.createElement('span'), { className: 'odo-sep', textContent: c }));
        return null;
      }
      const digit = Object.assign(document.createElement('span'), { className: c === BLANK ? 'odo-digit odo-blank' : 'odo-digit' });
      const column = Object.assign(document.createElement('span'), { className: 'odo-col' });
      for (const d of DIGITS) column.append(Object.assign(document.createElement('span'), { textContent: d }));
      digit.append(column);
      this.#wheel.append(digit);
      return column;
    });
    this.#turnTo(laid);
    requestAnimationFrame(() => requestAnimationFrame(() => this.#wheel.classList.remove('is-still')));
  }
}
