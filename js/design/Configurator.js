/**
 * The configurators' panels: fills each `[data-options="field"]` with the catalogue's options as
 * radio inputs, tells the configuration what the visitor picks, and shows the result (the paint's
 * name, the figures and legal line of the version, the summary, the total, the showroom's line).
 * The panels' words are in the HTML; this only adds the options and the numbers. What a choice changes
 * fades in place of what it was (ContentSwap) and has its room kept, so an open panel never moves.
 * One markup for both looks: a chip on a wide screen, a tile in the phone's low bar (drift.css). What
 * only a tile shows is `tile-only`: elsewhere it has no box, and is neither seen nor read.
 */
import { FINISHES, SIX_ONLY, VERSIONS, WHEELS, optionsFor, wheelPrice } from '../rules/catalogue.js';
import { ContentSwap } from './ContentSwap.js';
import { Odometer } from './Odometer.js';

const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const extra = (price) => (price > 0 ? `+${money.format(price)}` : 'Included');
/** A design that costs extra on some version says it on each, with the room of both words */
const everCosts = (wheel) => Object.values(VERSIONS).flat().some((version) => wheelPrice(wheel, version) > 0);
const legalLine = (version) => `${version.gkm ? `CO₂ class ${version.co2} · ${version.gkm} g/km.` : `CO₂ class ${version.co2}.`} ${version.legal}`;

/** A version's figures on its tile: how far it goes or how strong it is, then its sprint */
const figuresLine = ({ figures: [[value, unit], , [sprint]] }) => `${value} ${unit.split(' · ')[0]} · ${sprint} s`;

/** An option's name. `data-name`: its tile keeps the room of the bold letters it takes once chosen, so its neighbours never move */
const named = (text, tag = 'span') => `<${tag} data-name="${text}">${text}</${tag}>`;
const tileNote = (text) => `<span class="tile-only tile-note">${text}</span>`;
/** What an option adds to the price; one that adds nothing says so on its tile alone */
const added = (o) => (o.price > 0 ? `<em>${extra(o.price)}</em>` : tileNote(extra(o.price)));

/** How each field's options are drawn */
const DRAW = Object.freeze({
  // the whole phrase for a screen reader; a tile shows its name and its price
  paint: (o) => `<span class="cfg-swatch" style="--swatch: ${o.hex}" aria-hidden="true"></span><span class="visually-hidden">${o.label}, ${FINISHES[o.finish].label.toLowerCase()}, ${extra(o.price)}</span>`
    + `<span class="tile-only" aria-hidden="true"><span data-name="${o.label}">${o.label}</span></span><span class="tile-only tile-note" aria-hidden="true">${extra(o.price)}</span>`,
  // a design's price depends on the version: written by #refresh
  wheel: (o) => `<img class="tile-only tile-wheel" data-picture="wheel-${o.id}.webp" alt="" width="96" height="96" loading="lazy">${named(o.label)}`
    + (everCosts(o) ? `<em data-wheel-price="${o.id}" data-room="${extra(0)}&#10;${extra(o.price)}"></em>` : tileNote(extra(0))),
  rims: (o) => `<span class="cfg-dot" style="--swatch: ${o.hex}" aria-hidden="true"></span>${named(o.label)}`,
  calipers: (o) => `<span class="cfg-dot" style="--swatch: ${o.hex}" aria-hidden="true"></span>${named(o.label)}`,
  brightwork: (o) => `<span class="cfg-dot" style="--swatch: ${o.hex ?? '#d9dde1'}" aria-hidden="true"></span>${named(o.label)}`,
  // what it is and its price in one phrase, which folds where the card is narrow
  // a two-tone trim (Nacre's pearl and dark) paints its dot with both (`swatch`)
  trim: (o) => `<span class="cfg-dot cfg-dot--big" style="--swatch: ${o.swatch ?? o.hex}" aria-hidden="true"></span>${named(o.label, 'b')}<span>${o.detail}<span class="cfg-sep"> · </span><span class="cfg-price">${extra(o.price)}</span></span>`,
  inlay: (o) => `<span class="cfg-dot" style="--swatch: ${o.hex}" aria-hidden="true"></span>${named(o.label)}${added(o)}`,
  blade: (o) => `<span class="cfg-dot cfg-dot--glow" style="--swatch: ${o.hex}" aria-hidden="true"></span>${named(o.label)}`,
  energy: (o) => `${named(o.label, 'b')}<span>${o.detail}</span>${tileNote(`From ${money.format(VERSIONS[o.id][0].price)}`)}`,
  exhaust: (o) => `<span class="tile-only tile-tips" aria-hidden="true">${'<i></i>'.repeat(o.tips)}</span>${named(o.label)}${added(o)}`,
  cover: (o) => `<span class="cfg-dot" style="--swatch: ${o.hex}" aria-hidden="true"></span>${named(o.label)}${added(o)}`,
  // its figures follow under the cards (data-figures), or lie on its tile: the card keeps the name and the
  // price, which follow the energy (both have the same two versions): written by #refresh
  version: (o) => `${named(o.id, 'b')}<em data-version-price="${o.id}"></em><span class="tile-only tile-note" data-version-figures="${o.id}"></span>`,
});

export class Configurator {
  #root;
  #configuration;
  #lede;
  #totals = [];
  #swaps = new WeakMap(); // each element whose content changes, and its ContentSwap

  constructor(root, configuration, { lede = null } = {}) {
    this.#root = root;
    this.#configuration = configuration;
    this.#lede = lede;
    if (!root) return;
    this.#renderOptions();
    this.#renderLegalLines();
    // each panel's total rolls like a counter
    this.#totals = [...root.querySelectorAll('[data-total]')].map((node) => new Odometer(node));
    root.addEventListener('change', (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== 'radio') return;
      // the field comes from our own markup; the value is checked against the catalogue there
      const field = input.closest('[data-options]')?.dataset.options;
      if (field) this.#configuration.choose(field, input.value);
      this.#refresh();   // a refused value leaves the radios showing the real choice
    });
    configuration.onChange(() => this.#refresh());
    this.#refresh();
  }

  /**
   * The tiles' pictures (the wheels'), asked for once the car is up and never with the page. The browser fetches them at once in
   * the low bar, whose closed tabs keep their place, and leaves them on a wide screen, where no tile shows (`loading="lazy"`;
   * measured in the three engines on 2026-12-27)
   */
  loadPictures() {
    for (const picture of this.#root?.querySelectorAll('img[data-picture]') ?? []) picture.src = picture.dataset.picture;
  }

  /** Every group's options, as radio inputs named after their field */
  #renderOptions() {
    const { energy } = this.#configuration.choice;
    for (const box of this.#root.querySelectorAll('[data-options]')) {
      const field = box.dataset.options;
      if (!Object.hasOwn(DRAW, field)) continue;
      const draw = DRAW[field];
      box.innerHTML = optionsFor(field, energy).map((option) => (
        `<label class="cfg-option cfg-option--${field}"><input type="radio" name="cfg-${field}" value="${option.id}">${draw(option)}</label>`
      )).join('');
    }
  }

  /** Every version's legal line, in one place: the chosen one alone is seen, the longest one keeps its room */
  #renderLegalLines() {
    for (const place of this.#root.querySelectorAll('[data-legal]')) {
      place.innerHTML = Object.entries(VERSIONS).flatMap(([energy, versions]) => versions.map((version) => (
        `<span data-legal-of="${energy} ${version.id}" hidden>${legalLine(version)}</span>`
      ))).join('');
    }
  }

  /** What takes the place of an element's content, never at once */
  #swapOf(node) {
    if (!this.#swaps.has(node)) this.#swaps.set(node, new ContentSwap(node));
    return this.#swaps.get(node);
  }

  #refresh() {
    const choice = this.#configuration.choice;
    const options = this.#configuration.options;
    for (const option of optionsFor('version', choice.energy)) {
      this.#text(`[data-version-price="${option.id}"]`, `From ${money.format(option.price)}`);
      this.#text(`[data-version-figures="${option.id}"]`, figuresLine(option));
    }
    for (const input of this.#root.querySelectorAll('input[type="radio"]')) {
      const field = input.closest('[data-options]')?.dataset.options;
      input.checked = Boolean(field) && choice[field] === input.value;
    }
    // each tab of a dock reads its group's choices (one field or several, named by our own markup):
    // the first one's colour on its dot, its name, then the others', which a narrow dock leaves out
    for (const node of this.#root.querySelectorAll('[data-choice]')) {
      const fields = node.dataset.choice.split(' ').filter((field) => Object.hasOwn(options, field));
      const chosen = fields.map((field) => options[field]);
      // a paint says its finish too; an E has none of the Six's own options: its tab says its drive
      const names = choice.energy === 'E' && fields.every((field) => SIX_ONLY.includes(field))
        ? [options.version.drive]
        : chosen.flatMap((option) => (option === options.paint ? [option.label, FINISHES[option.finish].label] : [option.label ?? option.id]));
      this.#swapOf(node).show(names.join(' · '), () => this.#writeTabChoice(node, chosen, names));
    }
    for (const price of this.#root.querySelectorAll('[data-wheel-price]')) {
      const wheel = WHEELS.find((option) => option.id === price.dataset.wheelPrice);
      if (wheel) this.#swapOf(price).show(extra(wheelPrice(wheel, options.version)));
    }
    for (const total of this.#totals) total.show(money.format(this.#configuration.price));
    const version = options.version;
    const versionName = `${choice.energy} ${version.id}`;
    for (const instruments of this.#root.querySelectorAll('[data-figures]')) {
      this.#swapOf(instruments).show(versionName, () => this.#writeInstruments(instruments, choice.energy, version.figures));
    }
    if (this.#root.dataset.energy !== choice.energy) {
      this.#root.dataset.energy = choice.energy;   // the Six's own options, or the E's own facts
      // over the low bar both lie in one strip: those that come are read from their start
      this.#root.querySelector('.cfg-tabpanel--extras')?.scrollTo({ left: 0, behavior: 'instant' });
    }
    for (const line of this.#root.querySelectorAll('[data-legal-of]')) line.hidden = line.dataset.legalOf !== versionName;
    if (choice.energy === 'E') {
      this.#text('[data-fact="boot"]', version.boot);
      this.#text('[data-fact="drive"]', version.drive);
    }
    this.#refreshSummary(choice, options);
    if (this.#lede) this.#swapOf(this.#lede).show(`The Cordeau in ${options.paint.label}, on ${options.wheel.label} wheels.`);
  }

  /** The finale's list: as many lines for an E as for a Six, and only the ones that change fade */
  #refreshSummary(choice, options) {
    const version = options.version;
    const rows = [
      ['Paint', `${options.paint.label}, ${FINISHES[options.paint.finish].label.toLowerCase()}`],
      ['Wheels', `${options.wheel.label}, ${options.rims.label.toLowerCase()}`],
      ['Calipers', options.calipers.label],
      ['Brightwork', options.brightwork.label],
      ['Interior', `${options.trim.label}, ${options.trim.detail.toLowerCase()}`],
      ['Inlays', options.inlay.label],
      ['Light blade', options.blade.label],
      ['Energy', `${options.energy.label} ${version.id}, ${version.figures[0][0]} ${version.figures[0][1]}`],
    ];
    if (choice.energy === 'Six') {
      rows.push(['Exhaust', `${options.exhaust.label}, ${options.exhaust.detail.toLowerCase()}`], ['Engine cover', options.cover.label]);
    } else {
      rows.push(['Front boot', version.boot], ['Drive', version.drive]);
    }
    for (const summary of this.#root.querySelectorAll('[data-summary]')) {
      if (!summary.children.length) summary.innerHTML = rows.map(() => '<div><dt class="mono"></dt><dd></dd></div>').join('');
      rows.forEach(([key, value], place) => {
        this.#swapOf(summary.children[place]).show(`${key}: ${value}`, (row) => {
          row.querySelector('dt').textContent = key;
          row.querySelector('dd').textContent = value;
        });
      });
    }
  }

  /** A tab's line: the first choice's colour on its dot, its name, then the other names */
  #writeTabChoice(node, chosen, [first, ...others]) {
    const tinted = chosen.find((option) => typeof option.hex === 'string');
    if (tinted) node.style.setProperty('--swatch', tinted.swatch ?? tinted.hex);
    const more = others.map((name) => Object.assign(document.createElement('span'), { className: 'cfg-tab-more', textContent: ` · ${name}` }));
    node.querySelector('[data-choice-label]')?.replaceChildren(first ?? '', ...more);
  }

  /** Each figure in its instrument: an arc as far as its gauge (the catalogue's), the value inside, in its energy's ink */
  #writeInstruments(node, energy, figures) {
    node.innerHTML = figures.map(([value, unit, gauge]) => (
      `<div class="cfg-gauge cfg-gauge--${energy === 'E' ? 'electric' : 'six'}" style="--gauge: ${gauge}"><dt class="mono">${unit}</dt><dd class="cfg-figure">${value}</dd></div>`
    )).join('');
  }

  #text(selector, value) {
    for (const node of this.#root.querySelectorAll(selector)) this.#swapOf(node).show(value);
  }
}
