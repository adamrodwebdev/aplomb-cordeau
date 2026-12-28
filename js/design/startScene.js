/**
 * Boots the scene after the first paint, one short task at a time, then runs the loop only while
 * something moves (or the water breathes, at thirty pictures a second), and never while the tab is hidden.
 */
import { TextureLoader } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { CHIP_PATIENCE } from '../rules/boot.js';
import { CAR, JOURNEY, LANDING } from '../rules/choreography.js';
import { DEG } from '../rules/math.js';
import { ChipPatience } from '../logic/ChipPatience.js';
import { StoryPlace } from '../logic/StoryPlace.js';
import { readThroughCuts } from '../connection.js';
import { Clock, nextTask } from '../time.js';
import { Environments } from './Environments.js';
import { Stage } from './Stage.js';
import { CarRig } from './CarRig.js';
import { PlumbLine } from './PlumbLine.js';
import { ReadingPlace } from './ReadingPlace.js';
import { SceneDirector } from './SceneDirector.js';
import { SceneLoop } from './SceneLoop.js';
import { CarLook } from './CarLook.js';
import { CabinScreens } from './CabinScreens.js';
import { ChipKeeper } from './ChipKeeper.js';
import { SoundToggle } from './SoundToggle.js';
import { FILES, pickTier } from './sceneFiles.js';

const { cabin: CABIN, wheels: WHEELS, engine: ENGINE, shadow: SHADOW, environments: ENVIRONMENT_FILES } = FILES;
const MAX_MODEL_BYTES = 4 * 1024 * 1024; // each file is read at the door: size first, then the GLB magic
const PAST_THE_STORY = ':is(.after, .notes, .site-footer) :is(h2, h3, p, li)'; // the texts that follow the landing

/**
 * The declared length of a body read as it comes: a plain count of bytes, within the limit; null when
 * it is missing, not digits only, or compressed (the count would be the compressed one)
 */
function declaredLength(response) {
  if (response.headers.get('content-encoding')) return null;
  const text = response.headers.get('content-length');
  if (text === null || !/^\d{1,10}$/.test(text)) return null;
  const length = Number(text); // digits only, checked above: a whole, strict count
  return Number.isSafeInteger(length) && length > 0 ? length : null;
}

/**
 * The body, at most MAX_MODEL_BYTES, its bytes told to `onBytes(received, total)` as they come (the
 * story gate's bar). `total` is the declared length; when the host compresses the file (GitHub Pages
 * gzips GLB), the declared length is the compressed one, so the bytes, counted as they come out
 * decoded, are told against `expected`, the file's known size. Without a way to tell, it is read
 * whole, then measured.
 */
async function readBody(response, { onBytes = null, expected = null } = {}) {
  const declared = declaredLength(response);
  if (declared !== null && declared > MAX_MODEL_BYTES) throw new Error('model: too large');
  const total = declared ?? (Number.isSafeInteger(expected) && expected > 0 ? expected : null);
  if (total === null || !response.body || !onBytes) {
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > MAX_MODEL_BYTES) throw new Error('model: too large');
    return buffer;
  }
  const chunks = [];
  const reader = response.body.getReader();
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    // a declared length is a promise; the decoded body is only held to the limit
    if (received > (declared ?? MAX_MODEL_BYTES)) {
      await reader.cancel();
      throw new Error(declared === null ? 'model: too large' : 'model: longer than declared');
    }
    chunks.push(value);
    onBytes(received, total);
  }
  if (declared !== null && received !== declared) throw new Error('model: shorter than declared');
  const body = new Uint8Array(received);
  let at = 0;
  for (const chunk of chunks) {
    body.set(chunk, at);
    at += chunk.byteLength;
  }
  return body.buffer;
}

/** `counting`: { onBytes, expected } for the story gate's bar, or nothing for a file read later */
async function loadModel(url, counting = {}) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`model: HTTP ${response.status}`);
  const buffer = await readBody(response, counting);
  const head = new DataView(buffer, 0, Math.min(12, buffer.byteLength));
  if (buffer.byteLength < 12 || head.getUint32(0, true) !== 0x46546c67 || head.getUint32(4, true) !== 2) throw new Error('model: not a glTF 2 binary');
  // meshopt-compressed (2.9 MB instead of 9.4 for the exterior): its decoder is WebAssembly, which a
  // strict CSP must allow with 'wasm-unsafe-eval' on the real site. It decodes in two workers (their
  // code comes as a blob: the real site's CSP needs `worker-src blob:`): on the main thread the
  // exterior took one task of 0.4 s
  MeshoptDecoder.useWorkers(2);
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buffer, '');
}

/**
 * `bootProgress` (BootProgress) hears each step of the boot and the body's bytes: the story gate draws
 * them for a visitor who tries to scroll before the car is live. `stopped()`: the page has stacked without
 * the scene. `onLost`: the graphics chip left the page and stays away, the page has to stack
 */
export async function startScene({ canvas, page, landing, plumbElement, captionElement, journeyElement, notesElement, soundButton, configuration, turntable, turnButtons, debugElement, flags, stopped, onLost, bootProgress }) {
  bootProgress.reach('code');
  // the visitor may take the page without the scene at any moment of the boot: nothing goes on behind it then
  if (stopped()) return;
  const settings = pickTier(flags);
  // the modules' evaluation and the WebGL context's opening, each in its own task (one of 78 ms)
  await nextTask();
  const stage = new Stage(canvas, settings.dpr);
  const environments = new Environments(stage.renderer, ENVIRONMENT_FILES);
  let director = null; // the scene, once its files are in
  let loop = null; // its frames, once it is ready to be seen
  let sound = null;
  const chip = new ChipKeeper(canvas, {
    patience: new ChipPatience(CHIP_PATIENCE),
    now: () => performance.now(),
    isInSight: () => !document.hidden,
    redraw: async () => {
      await environments.draw();
      await director?.warm();
    },
    draw: () => {
      performance.mark('drift:chip-back'); // its lights drawn, its programs compiled again
      loop?.ask();
    },
    giveUp: () => {
      if (stopped()) return;
      sound?.stop();
      onLost();
    },
  });
  // three checks each new program's link on its first use: a synchronous round trip to the GPU that
  // held frames 40 to 60 ms while the cabin's and the engine's programs compiled. Off but in debug.
  stage.renderer.debug.checkShaderErrors = flags.checks;
  await nextTask();
  // the tyres write the headline in the road with the page's face: it must be there before. The
  // environments come from files: drawn here, PMREM held the main thread 0.5 s (2 s on Lighthouse's phone)
  const [gltf, shadowPlate] = await Promise.all([
    loadModel(settings.exterior, { onBytes: (received, total) => bootProgress.bytes(received, total), expected: settings.exteriorBytes }),
    new TextureLoader().loadAsync(SHADOW),
    environments.load().then(() => chip.whileHere(() => environments.draw())),
    document.fonts.load('64px "Aplomb Estoc Fierce"').catch(() => []),
  ]);
  bootProgress.reach('files');
  await nextTask();
  if (stopped()) return;
  const rig = await CarRig.build(gltf.scene, { cgHeight: CAR.cgHeight, moving: CAR.hinges });
  if (stopped()) return; // the canvas, hidden, would have no size for what follows
  // the car wears the visitor's configuration from the start, then follows each choice
  const look = new CarLook(rig.object);
  look.dress(configuration.options, true);
  bootProgress.reach('rig');
  rig.useWheels(configuration.options.wheel.id);
  rig.usePowertrain(configuration.options);
  const screens = new CabinScreens();
  // one screen of the story, in pixels: the landing stays pinned for LANDING.screens of them. Never window.innerHeight: on a phone
  // it grows by a sixth once the browser's bars have slid away, and the story jumped then, its last panel left over the page's
  // next section (seen on a real phone, 2026-12-27)
  const screenHeight = () => (landing.offsetHeight - page.offsetHeight) / LANDING.screens;
  const storyStart = () => landing.getBoundingClientRect().top + window.scrollY;
  const story = new StoryPlace({
    measure: () => ({ scrolled: -landing.getBoundingClientRect().top, screen: screenHeight() }),
    scrollTo: (pixels) => window.scrollTo({ top: storyStart() + pixels, behavior: 'instant' }),
    ends: LANDING.screens + 1, // the stage, unpinned, has scrolled out of the window
    text: new ReadingPlace(document.querySelectorAll(PAST_THE_STORY), document.querySelector('.masthead')),
  });
  // the plumb line, the chapters' index: a link takes the visitor that many screens down the landing
  const plumb = new PlumbLine(plumbElement, {
    goTo: (screens) => window.scrollTo({
      top: storyStart() + screens * screenHeight(),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    }),
    reduced: window.matchMedia('(prefers-reduced-motion: reduce)'),
    stopped,
  });
  // a link elsewhere that names a chapter (the showroom's "Configure") goes there as the index's would;
  // the chapter's name is checked against the index's own (PlumbLine.jump). Without the scene it is a plain link again
  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('a[data-jump]') : null;
    if (!link || stopped()) return;
    event.preventDefault();
    plumb.jump(link.dataset.jump);
  });
  director = new SceneDirector({
    stage,
    rig,
    environments,
    shadowPlate,
    page,
    root: document.documentElement,
    plumb,
    canvas,
    caption: captionElement,
    journey: journeyElement,
    look,
    notes: notesElement,
    settings,
    debug: flags.debug ? debugElement : null,
  });
  // ?debug=1 only: the scene for inspection from the console or a test script
  if (flags.debug) window.aplombDebug = Object.freeze({ scene: stage.scene, camera: stage.camera, renderer: stage.renderer });
  // the canvas as the page lays it out, and what the bars leave in view of it: the height of the chapters' layer, which is fixed to
  // the window's four sides. No figure of the window itself: a zoom with two fingers shrinks innerWidth and innerHeight in WebKit
  // (its bug 245361), and the car would come out stretched
  const fitCanvas = () => director.resize({ width: canvas.clientWidth, height: canvas.clientHeight, seen: journeyElement.clientHeight });
  fitCanvas();
  director.aim(story.read(), true);
  await nextTask();
  await chip.whileHere(() => director.warm());
  if (stopped()) return;
  bootProgress.reach('warm');
  // the visitor's sound, off until they ask: the engine they configured, as the car leaves
  if (soundButton) sound = new SoundToggle(soundButton, director);

  const clock = new Clock();
  loop = new SceneLoop({
    frame: (seconds, now, isDrawn) => director.frame(seconds, now, isDrawn),
    canDraw: () => chip.isHere,
    now: () => clock.now(),
    stopped,
    isInSight: !document.hidden,
    onLive: () => {
      document.documentElement.classList.add('scene-live'); // the poster, the same picture, gives way
      bootProgress.reach('live'); // the story gate lets the page go
      // the tonal arc's other lights (1 MB), read once the scene is up: the white studio, the
      // workshop, the night and dusk; the night studio stands in until each is there
      window.setTimeout(() => environments.more(async (name) => {
        await chip.whileHere(() => environments.draw([name]));
        loop.ask();
      }, stopped), 1200);
    },
  });

  // the cabin, once the visitor heads for it: seated in the body, dressed as chosen, compiled ahead.
  // The late models' steps are marked (drift:…) for the performance panel and the trace scripts.
  let cabinAsked = false;
  let seated = null; // the cabin and the wheels, settled: the engine set waits for them
  const askCabin = (place) => {
    if (cabinAsked || place < JOURNEY.cabinFrom) return;
    cabinAsked = true;
    const cabinDone = readThroughCuts(() => loadModel(CABIN), stopped)
      .then(async (cabin) => {
        performance.mark('drift:cabin-parsed');
        if (stopped()) return;
        await nextTask();
        // readied off the scene and compiled before it is seated: no frame waits on its programs.
        // Each step in its own task: merged, dressed and compiled at once they took 66 ms
        const inside = await rig.readyCabin(cabin.scene);
        await nextTask();
        if (stopped()) return;
        look.adopt(inside);
        screens.bind(rig.screens);
        screens.draw(configuration.options);
        await nextTask();
        if (stopped()) return;
        performance.mark('drift:cabin-warm');
        await chip.whileHere(() => director.warm(inside));
        if (stopped()) return;
        rig.seatCabin(inside);
        performance.mark('drift:cabin-seated');
        loop.ask();
      })
      .catch((error) => console.warn('[drift] the cabin stays closed:', error));
    // the Aero 23 and Rayon 23 (0.7 MB), for the exterior's wheel choice
    const wheelsDone = readThroughCuts(() => loadModel(WHEELS), stopped)
      .then(async (kits) => {
        performance.mark('drift:wheels-parsed');
        if (stopped()) return;
        await nextTask();
        const wheels = rig.readyWheels(kits.scene);
        look.adopt(wheels);
        await chip.whileHere(() => director.warm(wheels));
        if (stopped()) return;
        rig.seatWheels(wheels);
        performance.mark('drift:wheels-seated');
        loop.ask();
      })
      .catch((error) => console.warn('[drift] only the Fan 25 wheels:', error));
    seated = Promise.all([cabinDone, wheelsDone]);
    askEngine(place);
  };

  // the engine set (1.5 MB, its Six baked), from the exterior chapter on, after the cabin and the wheels: the bay,
  // the Six's engine and the E's boot, readied and compiled off the scene, then seated under the bonnet
  let engineAsked = false;
  const askEngine = (place) => {
    if (engineAsked || !seated || place < JOURNEY.engineFrom) return;
    engineAsked = true;
    seated
      .then(() => readThroughCuts(() => loadModel(ENGINE), stopped))
      .then(async (set) => {
        performance.mark('drift:engine-parsed');
        if (stopped()) return;
        await nextTask();
        const engine = rig.readyEngine(set.scene);
        look.adopt(engine, ['cover']); // the struts' chrome stays chrome whatever the brightwork
        performance.mark('drift:engine-warm');
        await chip.whileHere(() => director.warm(engine));
        if (stopped()) return;
        const seatedAt = performance.now();
        rig.seatEngine(engine, JOURNEY.bonnet.open * DEG); // the parts' paths bend under the bonnet open that far
        performance.measure('drift:seat-engine', { start: seatedAt, end: performance.now() });
        loop.ask();
      })
      .catch((error) => console.warn('[drift] the bonnet stays shut:', error));
  };

  // once the visitor chose the page without the scene, nothing follows the scroll any more: no frame, no model fetched
  window.addEventListener('scroll', () => {
    if (stopped()) return;
    const place = story.read();
    director.aim(place);
    askCabin(place);
    askEngine(place);
    loop.ask();
  }, { passive: true });
  window.addEventListener('resize', () => {
    if (stopped()) return;
    fitCanvas();
    director.aim(story.read());
    loop.ask();
  });
  document.addEventListener('visibilitychange', () => loop.see(!document.hidden));

  // a menu's tab opens: on a phone the camera comes to what it changes
  journeyElement.addEventListener('tabopen', (event) => {
    if (stopped()) return;
    director.attend(event.detail);
    loop.ask();
  });

  // turning the parked car: drag, or the two buttons for the keyboard
  let dragFrom = null;
  turntable.addEventListener('pointerdown', (event) => {
    if (!director.canTurnCar) return;
    dragFrom = event.clientX;
    turntable.setPointerCapture(event.pointerId);
    turntable.classList.add('is-grabbing');
  });
  turntable.addEventListener('pointermove', (event) => {
    if (dragFrom === null) return;
    director.turnBy(((event.clientX - dragFrom) / window.innerWidth) * Math.PI * 1.6);
    dragFrom = event.clientX;
    loop.ask();
  });
  const release = () => {
    dragFrom = null;
    turntable.classList.remove('is-grabbing');
  };
  turntable.addEventListener('pointerup', release);
  turntable.addEventListener('pointercancel', release);
  for (const button of turnButtons) {
    button.addEventListener('click', () => {
      director.turnBy(button.dataset.turn === '-1' ? -Math.PI / 6 : Math.PI / 6);
      loop.ask();
    });
  }

  // the studio's light follows the visitor's theme: a switch is drawn at once
  new MutationObserver(() => loop.ask()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  let paint = configuration.options.paint.id;
  configuration.onChange(() => {
    if (configuration.options.paint.id !== paint) director.sweep();
    paint = configuration.options.paint.id;
    look.dress(configuration.options);
    rig.useWheels(configuration.options.wheel.id);
    rig.usePowertrain(configuration.options);
    screens.draw(configuration.options);
    loop.ask();
  });

  // the first frame, in the window as it is now: the phone may have been turned while the scene was coming
  fitCanvas();
  const place = story.read();
  director.aim(place, true);
  askCabin(place); // a reload half-way down the landing
  loop.ask();
}
