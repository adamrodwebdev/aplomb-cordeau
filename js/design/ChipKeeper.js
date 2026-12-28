/**
 * Keeps the scene when the graphics chip leaves the page and comes back, from the scene's first second on: a phone can take it back from
 * a visitor who answers a message while the car is still coming. three.js asks the browser for the chip, then sends it the shapes, the
 * pictures and the programs again as they are drawn; `redraw` draws what lay on the chip alone (the lights that the paint reflects). The
 * same picture then fades in where the visitor is: the story goes on meanwhile, without its picture. If the chip stays away
 * (ChipPatience), `giveUp` takes the page on without it.
 */
const LOOK_EVERY_MS = 500;
const FADE_MS = 250;

export class ChipKeeper {
  #canvas;
  #patience;
  #now;
  #isInSight;
  #redraw;
  #draw;
  #giveUp;
  #state = 'here'; // then 'away', then 'redrawing' once it is back
  #losses = 0;
  #looking = 0; // the timer that runs until the scene is back
  #onReturn = []; // what waits for the scene drawn again
  #onLeaving = []; // what stops when the chip leaves

  /**
   * To be made after the renderer, whose own listeners come first. `now()`: milliseconds; `isInSight()`: the visitor sees the page;
   * `redraw()`: draws again what lay on the chip alone, of what the scene has by then; `draw()`: asks for a frame
   */
  constructor(canvas, { patience, now, isInSight, redraw, draw, giveUp }) {
    this.#canvas = canvas;
    this.#patience = patience;
    this.#now = now;
    this.#isInSight = isInSight;
    this.#redraw = redraw;
    this.#draw = draw;
    this.#giveUp = giveUp;
    canvas.addEventListener('webglcontextlost', () => this.#leave());
    canvas.addEventListener('webglcontextrestored', () => this.#comeBack());
  }

  /** The chip is there and its lights are drawn. Away, or back a moment ago, a picture would show nothing, or the car in the dark */
  get isHere() {
    return this.#state === 'here';
  }

  /** Does `step` (lights drawn, programs compiled) with the chip there from its start to its end: if it leaves meanwhile, once more on its return */
  async whileHere(step) {
    for (;;) {
      if (this.#state !== 'here') await new Promise((resolve) => { this.#onReturn.push(resolve); });
      const losses = this.#losses;
      await Promise.race([step(), new Promise((resolve) => { this.#onLeaving.push(resolve); })]);
      if (losses === this.#losses) return;
    }
  }

  #leave() {
    this.#losses += 1;
    this.#state = 'away';
    this.#patience.lose(this.#now());
    for (const resolve of this.#onLeaving.splice(0)) resolve();
    if (this.#patience.isSpent) {
      this.#stopWaiting();
      return;
    }
    clearInterval(this.#looking);
    this.#looking = setInterval(() => {
      this.#patience.wait(this.#now(), this.#isInSight());
      if (this.#patience.isSpent) this.#stopWaiting();
    }, LOOK_EVERY_MS);
  }

  #stopWaiting() {
    clearInterval(this.#looking);
    this.#losses += 1; // a chip that comes back from now on finds nobody waiting
    this.#giveUp();
  }

  async #comeBack() {
    if (this.#patience.isSpent) return;
    const losses = this.#losses;
    this.#state = 'redrawing';
    this.#patience.startAgain(this.#now());
    try {
      await this.#redraw();
    } catch (error) {
      console.warn('[drift] the scene could not be drawn again:', error);
      if (losses === this.#losses) this.#stopWaiting();
      return;
    }
    if (losses !== this.#losses) return; // it left again meanwhile, or the page went on without it
    clearInterval(this.#looking);
    this.#state = 'here';
    this.#canvas.animate([{ opacity: 0 }, {}], { duration: FADE_MS, easing: 'ease-out' });
    this.#draw();
    for (const resolve of this.#onReturn.splice(0)) resolve();
  }
}
