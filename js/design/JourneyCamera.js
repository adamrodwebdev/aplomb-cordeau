/**
 * The journey's camera: it eases from shot to shot along the scroll (JOURNEY.camera). Outside, it moves on an arc round the car, in
 * the car's own frame (radius, angle, height), so it goes round the nose instead of through the bonnet. Inside the
 * cabin, the eye moves straight and the gaze swings round. The shots themselves are JourneyShots' business.
 */
import * as THREE from 'three';
import { JOURNEY } from '../rules/choreography.js';
import { smoothstep, wrapAngle } from '../rules/math.js';
import { blankShot } from './JourneyShots.js';

export class JourneyCamera {
  #shots;
  #from = blankShot(); // the two shots the camera is between
  #to = blankShot();
  #stretch = -1; // which two, by the first one's place in JOURNEY.camera
  #way = 0; // the angle from the one to the other, round the car
  #gazeFrom = new THREE.Vector3();
  #gazeTo = new THREE.Vector3();
  #gazeTarget = new THREE.Vector3();

  constructor(shots) {
    this.#shots = shots;
  }

  /**
   * The framing at `p` screens (what Stage.frame() takes), for the car where `carMatrix` puts it; `gaze` says which way the eye
   * looks: 'ahead', or 'back' at the rear seats; `way`, how far round the car it goes on this stretch, by the side it has taken
   * (radians, 0 for a turn of the head)
   */
  at(p, carMatrix) {
    const keys = JOURNEY.camera;
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1][0]) i += 1;
    const [p0, a] = keys[i];
    const [p1, b] = keys[i + 1];
    const t = smoothstep(p0, p1, p);
    const isSameStretch = i === this.#stretch;
    this.#stretch = i;
    this.#shots.follow(carMatrix);
    const from = this.#shots.read(a, this.#from);
    const to = this.#shots.read(b, this.#to);
    const { position, target, gaze, way } = from.inside && to.inside ? this.#turnHead(from, to, t) : this.#goRound(from, to, t, isSameStretch);
    position.applyMatrix4(carMatrix);
    target.applyMatrix4(carMatrix);
    return {
      position: [position.x, position.y, position.z],
      target: [target.x, target.y, target.z],
      fov: from.fov + (to.fov - from.fov) * t,
      shift: [from.shift[0] + (to.shift[0] - from.shift[0]) * t, from.shift[1] + (to.shift[1] - from.shift[1]) * t],
      gaze,
      way,
    };
  }

  /**
   * A turn of the head inside the cabin (to the rear seats and back): the eye moves straight, the gaze swings round; a straight
   * line between the targets dipped through the seats
   */
  #turnHead(from, to, t) {
    const looksAlong = this.#gazeBetween(from, to, t);
    const gaze = looksAlong.z > 0 ? 'back' : 'ahead'; // the nose points to -z
    const position = from.position.lerp(to.position, t);
    return { position, target: this.#gazeTarget.copy(position).add(looksAlong), gaze, way: 0 };
  }

  /**
   * From one shot outside to the next, or in and out through the door: round the car, by the side that was the short one where the
   * stretch began. That side changes while a turned car comes straight, or while a closer view comes and goes: followed as it
   * changed, it made the camera cut to the other side of the car in one frame (14 m on a computer, 12 m on a phone)
   */
  #goRound(from, to, t, isSameStretch) {
    const fromRadius = Math.hypot(from.position.x, from.position.z);
    const radius = fromRadius + (Math.hypot(to.position.x, to.position.z) - fromRadius) * t;
    const fromAngle = Math.atan2(from.position.z, from.position.x);
    const short = wrapAngle(Math.atan2(to.position.z, to.position.x) - fromAngle);
    this.#way = isSameStretch ? this.#way + wrapAngle(short - this.#way) : short;
    const angle = fromAngle + this.#way * t;
    const position = from.position.set(radius * Math.cos(angle), from.position.y + (to.position.y - from.position.y) * t, radius * Math.sin(angle));
    return { position, target: from.target.lerp(to.target, t), gaze: 'ahead', way: this.#way };
  }

  /**
   * The gaze between two shots inside the cabin, in the car's frame: its heading turns the short way (forward to the rear seats goes
   * over the right shoulder), its pitch and its reach ease across
   */
  #gazeBetween(from, to, t) {
    const a = this.#gazeFrom.subVectors(from.target, from.position);
    const b = this.#gazeTo.subVectors(to.target, to.position);
    const [lengthA, lengthB] = [a.length(), b.length()];
    const yawA = Math.atan2(a.x, a.z);
    const yaw = yawA + wrapAngle(Math.atan2(b.x, b.z) - yawA) * t;
    const pitchA = Math.atan2(a.y, Math.hypot(a.x, a.z));
    const pitch = pitchA + (Math.atan2(b.y, Math.hypot(b.x, b.z)) - pitchA) * t;
    return a.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(lengthA + (lengthB - lengthA) * t);
  }
}
