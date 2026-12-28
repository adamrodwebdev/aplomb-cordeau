/**
 * The composition root. The page paints from HTML first: the inline script of index.html chooses
 * the layout before that paint and asks for this module once the browser reports it (asked for
 * earlier, this module and its imports weighed in Lighthouse's first paint). Without WebGL 2, with
 * Save-Data or reduced motion, the landing stays stacked (the road, then the showroom, with no
 * drift); otherwise it takes the scene's layout, the poster shows the scene's first frame, and the
 * scene boots when the visitor moves (SceneWake).
 * - Chosen here, the switch to the scene's layout could follow the first paint and move the
 *   showroom panel by a whole screen (CLS 1 in one Lighthouse run of three, 2026-11-16).
 * - The inline script reads the address's `motion` switch at the door, as logic/flags.js does.
 * - WebGL 2 is opened once, by the scene's renderer (a test context of its own cost 0.15 s before
 *   the first paint); if it cannot be, the boot fails and the page stacks (`fallBack`).
 */
import { readFlags } from './logic/flags.js';
import { Configuration } from './logic/Configuration.js';
import { BootProgress } from './logic/BootProgress.js';
import { BootWatch } from './logic/BootWatch.js';
import { BOOT_STEPS } from './rules/boot.js';
import { StoryGate } from './design/StoryGate.js';
import { Configurator } from './design/Configurator.js';
import { OptionTabs } from './design/OptionTabs.js';
import { SlidingStrip } from './design/SlidingStrip.js';
import { DockFold } from './design/DockFold.js';
import { DemoNotice } from './design/DemoNotice.js';
import { ContentSwap } from './design/ContentSwap.js';
import { SceneWake } from './design/SceneWake.js';
import { ThemeSwitch } from './design/ThemeSwitch.js';
import { firstScreenFiles, pickTier } from './design/sceneFiles.js';

const html = document.documentElement;
// too late: index.html gave up waiting for this code, and the page stands still, as its reader knows it by now
if (html.dataset.still !== undefined) throw new Error('the page stands still already');
const flags = readFlags(window.location.search);

let failed = false;

// the visitor's theme: the studio and the page after the story follow it, with or without the scene
const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
})();
const themeButton = document.querySelector('[data-theme-toggle]');
if (themeButton) new ThemeSwitch(html, themeButton, storage).start();

// the visitor's Cordeau and its panels work with or without the scene (they stack without it)
const configuration = new Configuration();
const journey = document.querySelector('[data-journey]');
const configurator = new Configurator(journey, configuration, { lede: document.querySelector('[data-config-lede]') });
// the menus in tabs, one group open at a time, and folding away to leave the render whole
if (journey) {
  for (const list of journey.querySelectorAll('[role="tablist"]')) new OptionTabs(list).start();
  for (const strip of journey.querySelectorAll('[data-strip]')) new SlidingStrip(strip).start();
  new DockFold(journey).start();
}
// the demo's notice: no test drive nor stock to book, it says so and leads to the maker's work
new DemoNotice(document.querySelector('[data-demo-notice]'), document.querySelectorAll('[data-demo]')).start();

// The boot's watchdog (BootWatch): the page stacks when the boot stops moving for STALL_MS (each step
// and each byte of the body counts), or is not up after LIMIT_MS. It was a flat 8 s, which a first
// visit on a slow network could pass while the car was still coming. While the code comes, its biggest
// module travels with no sign until it lands: that wait gets CODE_STALL_MS. On a 1.1 Mbit/s line a
// first visit took 24 s (2026-11-17); the visitor can always take the page without 3D from the gate.
const CODE_STALL_MS = 30000;
const STALL_MS = 12000;
const LIMIT_MS = 90000;
const LOOK_EVERY_MS = 1000;
const headline = document.getElementById('road-title');
let gate = null;
// the page's two layouts take each other's place with a fade, never at once (the user's rule of 2026-12-23)
const layout = new ContentSwap(document.body);
layout.nowShows('scene');

/**
 * Where the visitor is, kept from the scene's layout to the stacked one (the graphics chip can be lost anywhere in the story): the
 * heading of their chapter, or, past the story, the text they were reading. Returns what puts it back, once the page has stacked
 */
function holdPlace() {
  const landing = document.querySelector('[data-landing]');
  const { bottom } = landing.getBoundingClientRect();
  const isPastStory = bottom < html.clientHeight / 2;
  const chapter = document.querySelector('[data-chapter-link][aria-current]');
  return () => {
    if (isPastStory) window.scrollBy({ top: landing.getBoundingClientRect().bottom - bottom, behavior: 'instant' });
    else if (!chapter || chapter.dataset.chapterLink === 'road') window.scrollTo({ top: 0, behavior: 'instant' });
    else document.getElementById(chapter.hash.slice(1))?.scrollIntoView({ block: 'start', behavior: 'instant' });
  };
}

function fallBack(reason) {
  if (failed) return;
  failed = true;
  console.warn('[drift] the landing stays stacked:', reason);
  layout.show('stacked', () => {
    const putBack = holdPlace();
    html.classList.replace('has-scene', 'no-scene');
    html.dataset.light = 'page'; // no scene names the light any more: the header lies over plain sections, in the theme's own colours
    putBack();
    gate?.release();
  });
}

/**
 * While the scene's code comes (some forty modules, three.js among them, with no byte count), each
 * file that lands moves the bar a little and tells the watchdog the boot still moves: on a slow
 * network this phase alone took 6 s at 0 % (2026-11-17). Returns the way to stop counting.
 */
function countCodeFiles(progress) {
  if (typeof PerformanceObserver !== 'function') return () => {};
  const observer = new PerformanceObserver((list) => {
    for (let i = list.getEntries().length; i > 0; i -= 1) progress.codeFile();
  });
  try {
    observer.observe({ type: 'resource' });
  } catch {
    return () => {};
  }
  return () => observer.disconnect();
}

async function boot() {
  const now = () => performance.now();
  const progress = new BootProgress(now);
  // a visitor who scrolls before the car is live waits at the top, the boot's progress in sight
  const gateElement = document.querySelector('[data-gate]');
  if (gateElement) {
    gate = new StoryGate({
      html,
      element: gateElement,
      progress,
      focusAfter: headline,
      onSkip: () => {
        headline?.focus({ preventScroll: true }); // first: a chapter asked for meanwhile takes it from there
        fallBack('the visitor chose the page without the scene');
      },
    });
    gate.start();
  }
  const watch = new BootWatch({ limitMs: LIMIT_MS });
  const watchdog = window.setInterval(() => {
    if (failed) {
      window.clearInterval(watchdog);
      return;
    }
    const stallMs = progress.value < BOOT_STEPS.code ? CODE_STALL_MS : STALL_MS;
    const verdict = watch.look({ now: now(), changedAt: progress.changedAt, stallMs, isInSight: !document.hidden });
    if (verdict) fallBack(verdict);
  }, LOOK_EVERY_MS);
  const stopCounting = countCodeFiles(progress);
  try {
    const { startScene } = await import('./design/startScene.js').finally(stopCounting);
    await startScene({
      canvas: document.querySelector('[data-scene]'),
      page: document.querySelector('[data-stage]'),
      landing: document.querySelector('[data-landing]'),
      plumbElement: document.querySelector('[data-plumb]'),
      captionElement: document.querySelector('[data-water-caption]'),
      journeyElement: journey,
      notesElement: document.querySelector('[data-engine-notes]'),
      soundButton: document.querySelector('[data-sound]'),
      configuration,
      turntable: document.querySelector('[data-turntable]'),
      turnButtons: [...document.querySelectorAll('[data-turn]')],
      debugElement: document.querySelector('[data-debug]'),
      flags,
      stopped: () => failed,
      onLost: () => fallBack('the graphics chip was lost'),
      bootProgress: progress,
    });
    // up: its first frame comes with the next one (a hidden tab waits, and that is no stall)
    window.clearInterval(watchdog);
    configurator.loadPictures();
  } catch (error) {
    window.clearInterval(watchdog);
    fallBack(error);
  }
}

if (html.classList.contains('has-scene')) {
  try {
    new SceneWake(boot).watch(firstScreenFiles(pickTier(flags)));
  } catch (error) {
    fallBack(error); // a browser with WebGL 2 but without import maps (Safari 15 to 16.3): the scene's code cannot load there
  }
}
