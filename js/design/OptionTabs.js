/**
 * A menu's tabs (the cabin's: interior, inlays, light blade; the user's request of 2026-11-16): one
 * group of options open at a time, each tab reading its group's choice (the Configurator writes it),
 * so the menu still says the whole cabin. The WAI-ARIA tabs pattern with automatic activation, as a
 * panel shows at once: Left and Right walk the tabs and wrap round, Home and End go to the ends, Tab
 * goes on into the open panel's choices. The tab that opens says so to the page (`tabopen`): on a
 * phone the camera comes to what it changes.
 * The energy's tabs are the phone's low bar's alone. Where the styles leave a list without a box, its
 * panels lie one under the other, all in sight, and are no tab's.
 */
const STEPS = new Map([
  ['ArrowRight', (index, count) => (index + 1) % count],
  ['ArrowLeft', (index, count) => (index - 1 + count) % count],
  ['Home', () => 0],
  ['End', (index, count) => count - 1],
]);

export class OptionTabs {
  #list;
  #tabs;
  #panels;
  #openIndex;
  #listed = null; // whether the tabs are there to be used: the list has a box

  constructor(list) {
    this.#list = list;
    this.#tabs = [...list.querySelectorAll('[role="tab"]')];
    // each tab's panel, named by our own markup
    this.#panels = this.#tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));
    this.#openIndex = Math.max(0, this.#tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true'));
  }

  start() {
    this.#tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => this.#open(index));
      tab.addEventListener('keydown', (event) => this.#step(event, index));
    });
    // the list's box comes and goes with the window's width, and with the scene: the styles decide
    new ResizeObserver(() => {
      const listed = this.#list.getClientRects().length > 0;
      if (listed === this.#listed) return;
      this.#listed = listed;
      this.#showPanels();
    }).observe(this.#list);
  }

  /** An arrow, Home or End opens that tab and moves the focus there; the browser's shortcuts pass */
  #step(event, index) {
    const step = STEPS.get(event.key);
    if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const next = step(index, this.#tabs.length);
    this.#open(next);
    this.#tabs[next].focus();
  }

  #open(index) {
    this.#openIndex = index;
    this.#tabs.forEach((tab, k) => {
      tab.setAttribute('aria-selected', String(k === index));
      tab.tabIndex = k === index ? 0 : -1;
    });
    this.#showPanels();
    this.#tabs[index].dispatchEvent(new CustomEvent('tabopen', { bubbles: true, detail: this.#tabs[index].id }));
  }

  /** The open tab's panel alone; all of them where there is no tab to open one */
  #showPanels() {
    this.#panels.forEach((panel, k) => {
      if (!panel) return;
      panel.hidden = this.#listed !== false && k !== this.#openIndex;
      if (this.#listed === false) {
        panel.removeAttribute('role');
        panel.removeAttribute('aria-labelledby'); // a block without a role takes no name
      } else {
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', this.#tabs[k].id);
      }
    });
  }
}
