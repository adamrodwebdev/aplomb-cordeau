/**
 * The boot's watchdog (the story gate, 2026-11-17): it says when the scene has stopped coming, so that the page stacks without it. Only
 * the time before the visitor's eyes counts: a phone suspends the page of a visitor who went to another app, its downloads with it, or
 * takes the graphics chip back, and until 2026-12-28 the scene was given up the moment they came back. No DOM, no timer: it is asked
 * every second or so.
 */
const AWAKE_MS = 2500; // the most between two looks a second apart: past it, the page was suspended in between

export class BootWatch {
  #limitMs;
  #watched = 0; // ms, before the visitor's eyes since the first look
  #lookedAt = null;
  #changedAt = null;
  #watchedAtChange = 0;

  constructor({ limitMs }) {
    this.#limitMs = limitMs;
  }

  /**
   * Why the scene is given up, or null while it may still come. `now` and `changedAt` (the boot's last step or byte) are milliseconds
   * of one clock; `stallMs` is how long nothing may move; `isInSight`: the visitor sees the page
   */
  look({ now, changedAt, stallMs, isInSight }) {
    if (this.#lookedAt !== null && isInSight) this.#watched += Math.min(now - this.#lookedAt, AWAKE_MS);
    this.#lookedAt = now;
    if (changedAt !== this.#changedAt) {
      this.#changedAt = changedAt;
      this.#watchedAtChange = this.#watched;
    }
    if (this.#watched - this.#watchedAtChange > stallMs) return `the scene stopped coming for ${stallMs / 1000} s`;
    if (this.#watched > this.#limitMs) return `the scene was not up after ${this.#limitMs / 1000} s`;
    return null;
  }
}
