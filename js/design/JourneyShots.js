/**
 * The journey's shots, in the car's own frame: the layout's, or its own over the phone's low bar, where the tab that opens may
 * ask for a closer one (ATTENTION). The camera then comes to it in an ease of its own, while the scroll stands still.
 * SceneDirector reads two shots at each frame and eases from one to the other with the scroll.
 */
import * as THREE from 'three';
import { ATTENTION, ATTENTION_SECONDS } from '../rules/choreography.js';
import { smoothstep, wrapAngle } from '../rules/math.js';

const CLOSEST = 0.6; // the least share of its distance that a shot which fills the width comes to, on the widest upright screen

/** An empty shot, to be written into */
export const blankShot = () => ({ position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30, shift: [0, 0], inside: false });

const angleOf = ({ position }) => Math.atan2(position.z, position.x);

export class JourneyShots {
  #layout = null;
  #isOverBar = false;
  #aspect = 1;
  #worldToCar = new THREE.Matrix4();
  // a chapter's shot -> the one that takes its place: { shot (null: none, on its way back), from (null: it is there), progress, way (the
  // angle round the car, from the one to the other) }
  #closer = new Map();

  /** The picture's shape has changed: the layout, whether its menus lie in the low bar, its aspect (a phone's bars change that alone) */
  use(layout, isOverBar, aspect) {
    this.#aspect = aspect;
    if (layout === this.#layout && isOverBar === this.#isOverBar) return;
    this.#layout = layout;
    this.#isOverBar = isOverBar;
    for (const closer of this.#closer.values()) closer.progress = 1; // nothing eases from another screen's framing
  }

  /** Where the car stands now (its world matrix): the world's shots are read from its own frame */
  follow(carMatrix) {
    this.#worldToCar.copy(carMatrix).invert();
  }

  /**
   * A tab is open: the camera comes to what it changes, or back to the chapter's own view. Beside the car the menus ask for nothing
   * closer, and it is only kept in mind: a window that narrows to the low bar (a tablet held upright again) looks at what its open tab says
   */
  attend(tab) {
    if (!Object.hasOwn(ATTENTION, tab)) return;
    const { of, shot } = ATTENTION[tab];
    for (const name of of) {
      if ((this.#closer.get(name)?.shot ?? null) === shot) continue;
      this.#closer.set(name, this.#isOverBar ? { shot, from: this.read(name, blankShot()), progress: 0, way: 0 } : { shot, from: null, progress: 1, way: 0 });
    }
  }

  step(dt) {
    for (const closer of this.#closer.values()) closer.progress = Math.min(1, closer.progress + dt / ATTENTION_SECONDS);
  }

  /** Whether the camera is still on its way to a closer shot, or back */
  get moving() {
    return [...this.#closer.values()].some(({ progress }) => progress < 1);
  }

  /** A shot, or what stands in its place, written into `out` */
  read(name, out) {
    const closer = this.#isOverBar ? this.#closer.get(name) : undefined;
    this.#write(closer?.shot ?? name, out);
    return closer && closer.progress < 1 ? this.#ease(closer, out) : out;
  }

  /** From one framing to the next: round the car, never through it; inside it, straight */
  #ease(closer, out) {
    const { from } = closer;
    const t = smoothstep(0, 1, closer.progress);
    if (out.inside) {
      out.position.lerpVectors(from.position, out.position, t);
    } else {
      const fromRadius = Math.hypot(from.position.x, from.position.z);
      const radius = fromRadius + (Math.hypot(out.position.x, out.position.z) - fromRadius) * t;
      const fromAngle = angleOf(from);
      closer.way += wrapAngle(angleOf(out) - fromAngle - closer.way); // the short way, then the same one while a hand turns the car
      const angle = fromAngle + closer.way * t;
      out.position.set(radius * Math.cos(angle), from.position.y + (out.position.y - from.position.y) * t, radius * Math.sin(angle));
    }
    out.target.lerpVectors(from.target, out.target, t);
    out.fov = from.fov + (out.fov - from.fov) * t;
    out.shift = [from.shift[0] + (out.shift[0] - from.shift[0]) * t, from.shift[1] + (out.shift[1] - from.shift[1]) * t];
    return out;
  }

  /** The shot as the layout has it: narrow screens pull it back, but the cabin's */
  #write(name, out) {
    const { showroom, journey, overBar } = this.#layout;
    const shot = name === 'showroom' ? showroom : ((this.#isOverBar && overBar[name]) || journey[name]);
    out.position.fromArray(shot.position);
    out.target.fromArray(shot.target);
    if (shot.space !== 'car') {
      out.position.applyMatrix4(this.#worldToCar);
      out.target.applyMatrix4(this.#worldToCar);
    }
    if (!shot.inside) {
      const pull = Math.max(shot.fill ? CLOSEST : 1, this.#layout.refAspect / this.#aspect);
      out.position.sub(out.target).multiplyScalar(pull).add(out.target);
    }
    out.fov = shot.fov;
    out.shift = shot.shift;
    out.inside = Boolean(shot.inside);
    return out;
  }
}
