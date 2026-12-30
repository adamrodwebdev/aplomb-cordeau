/*! © 2026 AdamRodWebTech. All rights reserved. */
export class SlidingStrip{#t;constructor(t){this.#t=t}start(){new ResizeObserver(()=>this.#e()).observe(this.#t)}#e(){const t=this.#t;if(t.scrollWidth>t.clientWidth+1)t.tabIndex=0,t.setAttribute("role","group"),t.setAttribute("aria-label",t.dataset.strip);else for(const e of["tabindex","role","aria-label"])t.removeAttribute(e)}}
