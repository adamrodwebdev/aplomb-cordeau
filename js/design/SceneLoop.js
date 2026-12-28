/**
 * The scene's frames: one after the other while something moves, thirty a second while only the water does, none while the page is out of
 * sight or once it goes on without the scene. The story follows the scroll in each of them. Its picture is drawn only with the graphics
 * chip there and its lights drawn: a chip that came back is ready some 0.3 s later (ChipKeeper), and a picture drawn meanwhile would
 * show the car in the dark.
 */
const WATER_MS = 33; // from one picture to the next while only the water moves
const AHEAD_MS = 8; // the wait ends that long before the picture it is for: the browser then gives its next one, on a screen of 60, 90 or 120 a second

/** How long to wait after a frame that took `work` ms: a device that draws slowly keeps about half of its time */
const restAfter = (work) => Math.max(WATER_MS, 2 * work) - AHEAD_MS - work;

export class SceneLoop {
  #frame;
  #canDraw;
  #now;
  #stopped;
  #onLive;
  #isInSight;
  #last; // s, the frame before
  #resting = 0; // the timer of the water's next frame: one, however many frames were asked for meanwhile
  #isAsked = false;
  #isLive = false;

  /**
   * `frame(seconds, now, isDrawn)` plays the story on by that long and tells whether it still moves (`busy`) or only its water does
   * (`ambient`); `canDraw()`: the chip is there with its lights; `now()`: seconds; `stopped()`: the page goes on without the scene;
   * `onLive()`: the first picture is on screen
   */
  constructor({ frame, canDraw, now, stopped, onLive, isInSight }) {
    this.#frame = frame;
    this.#canDraw = canDraw;
    this.#now = now;
    this.#stopped = stopped;
    this.#onLive = onLive;
    this.#isInSight = isInSight;
    this.#last = now();
  }

  /** Something changed: a frame, at the browser's next picture */
  ask() {
    if (this.#isAsked || !this.#isInSight || this.#stopped()) return;
    this.#isAsked = true;
    requestAnimationFrame(() => this.#play());
  }

  /** The page leaves the visitor's sight, or comes back to it */
  see(isInSight) {
    this.#isInSight = isInSight;
    if (!isInSight) return;
    this.#last = this.#now(); // the time away is not played
    this.ask();
  }

  #play() {
    this.#isAsked = false;
    if (this.#stopped()) return;
    const now = this.#now();
    const seconds = now - this.#last;
    this.#last = now;
    const isDrawn = this.#canDraw();
    const { busy, ambient } = this.#frame(seconds, now, isDrawn);
    if (isDrawn && !this.#isLive) {
      this.#isLive = true;
      requestAnimationFrame(this.#onLive); // what was just drawn is on screen at the next picture
    }
    clearTimeout(this.#resting);
    if (busy) this.ask();
    else if (ambient) this.#resting = setTimeout(() => this.ask(), restAfter((this.#now() - now) * 1000));
  }
}
