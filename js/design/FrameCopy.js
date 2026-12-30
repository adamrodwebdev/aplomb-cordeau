/*! © 2026 AdamRodWebTech. All rights reserved. */
import*as r from"three";export class FrameCopy{#e=null;resize({width:e,height:t}){this.#e?.dispose(),this.#e=new r.FramebufferTexture(e,t),this.#e.minFilter=r.LinearFilter,this.#e.magFilter=r.LinearFilter}get texture(){return this.#e}take(e){e.copyFramebufferToTexture(this.#e)}}
