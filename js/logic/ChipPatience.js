/**
 * The graphics chip can leave the page: a phone takes it back from a page in the background, a driver starts again. The browser gives
 * it back most of the time, and the scene is drawn again. This says when the wait is over and the page goes on without the scene: an
 * empty floor for too long before the visitor's eyes, or a chip lost again and again. No DOM, no timer: it is asked every half second or so.
 */
const AWAKE_MS = 1500; // the most between two looks half a second apart: past it, the page was asleep in between, with the visitor away

export class ChipPatience {
  #limitMs;
  #mostLosses;
  #withinMs;
  #losses = []; // when each of the last ones came, in milliseconds of one clock
  #waited = 0; // ms, before the visitor's eyes
  #lookedAt = 0;

  /** `limitMs`: the longest wait in sight; `mostLosses` within `withinMs`: past them the chip is not to be trusted */
  constructor({ limitMs, mostLosses, withinMs }) {
    this.#limitMs = limitMs;
    this.#mostLosses = mostLosses;
    this.#withinMs = withinMs;
  }

  /** The wait is over, the page goes on without the scene */
  get isSpent() {
    return this.#waited >= this.#limitMs || this.#losses.length > this.#mostLosses;
  }

  /** The chip has just left */
  lose(now) {
    this.#losses = [...this.#losses.filter((at) => now - at < this.#withinMs), now];
    this.startAgain(now);
  }

  /** The wait starts: the chip has left, or it is back and the scene is drawn again, which has a wait of its own */
  startAgain(now) {
    this.#waited = 0;
    this.#lookedAt = now;
  }

  /** Still without its picture. The time that the page spends out of sight, or asleep, does not count */
  wait(now, isInSight) {
    if (isInSight) this.#waited += Math.min(now - this.#lookedAt, AWAKE_MS);
    this.#lookedAt = now;
  }
}
