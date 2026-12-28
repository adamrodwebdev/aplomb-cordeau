/**
 * A value that glides to its target with a little lag: the scroll's progress (the "scrub", which gives the drift its weight; the
 * page scrolls natively, only the progress the scene reads is smoothed), and the part of the canvas a phone's bars leave in view.
 */
export class Glide {
  #target = 0;
  #value = 0;
  #velocity = 0;
  #lagSeconds;

  /** `lagSeconds`: the time constant; it has settled after about three of them */
  constructor(lagSeconds) {
    this.#lagSeconds = lagSeconds;
  }

  aim(target) {
    this.#target = target;
  }

  /** There at once, without the lag */
  jump(value) {
    this.#target = value;
    this.#value = value;
    this.#velocity = 0;
  }

  step(dt) {
    const before = this.#value;
    this.#value += (this.#target - this.#value) * (1 - Math.exp(-dt / this.#lagSeconds));
    if (Math.abs(this.#target - this.#value) < 1e-4) this.#value = this.#target;
    this.#velocity = (this.#value - before) / Math.max(dt, 1e-4);
  }

  get value() {
    return this.#value;
  }

  /** The value's change in a second */
  get velocity() {
    return this.#velocity;
  }

  get settled() {
    return this.#value === this.#target;
  }
}
