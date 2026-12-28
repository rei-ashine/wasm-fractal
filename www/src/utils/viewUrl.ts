// The view of a fractal page in its address, as "?re=-0.75&im=0.1&zoom=8", so that a reload keeps
// it and a copied address opens it. Only what differs from the page's first view is there.

import { initialC, type Complex, type FractalDefinition } from '../config/fractalConfig.ts';
import {
  clampManualMaxIter, formatCenter, limitsFor, parseNumber, rangeCenter, rangeFromCenter, rangeWidth, zoomOf, type Range,
} from './viewMath.ts';

export interface ViewState {
  range: Range;
  // The iteration limit typed in, or null for Auto
  maxIter: number | null;
  // The Julia set's c
  c: Complex;
}

export function initialRange(def: FractalDefinition): Range {
  // The view's own four values, so the range is bit-identical to the config
  const { x_min, x_max, y_min, y_max } = def.view;
  return { x_min, x_max, y_min, y_max };
}

// A view for the query of an address. A value that is missing or cannot be read is the first
// view's. The narrowest width depends on the canvas, so the simulator applies that limit.
export function parseView(def: FractalDefinition, search: string): ViewState {
  const params = new URLSearchParams(search);
  const read = (name: string) => parseNumber(params.get(name) ?? '');
  const first = initialRange(def);
  const w0 = rangeWidth(first);
  const [re, im, zoom, iter] = ['re', 'im', 'zoom', 'iter'].map(read);
  const center = rangeCenter(first);
  const c = initialC(def);
  return {
    range: re === null && im === null && zoom === null
      ? first
      : rangeFromCenter(re ?? center.x, im ?? center.y, zoom ?? 1, w0, limitsFor(0)),
    maxIter: iter === null ? null : clampManualMaxIter(iter),
    c: def.type === 'julia' ? { re: read('cre') ?? c.re, im: read('cim') ?? c.im } : c,
  };
}

// The query of a view on a canvas of this many physical pixels: with the "?", or empty for the
// first view. The center has the digits one pixel needs. The zoom has 12, so that the deepest
// one is still at its limit when read back.
export function viewSearch(def: FractalDefinition, view: ViewState, pixels: number): string {
  const first = initialRange(def);
  const w0 = rangeWidth(first);
  const place = (range: Range) => {
    const center = rangeCenter(range);
    const pixelWidth = rangeWidth(range) / pixels;
    return {
      // Number drops the zeros at the end
      re: String(Number(formatCenter(center.x, pixelWidth))),
      im: String(Number(formatCenter(center.y, pixelWidth))),
      zoom: String(Number(zoomOf(range, w0).toPrecision(12))),
    };
  };
  const params = new URLSearchParams();
  const { re, im, zoom } = place(view.range);
  const start = place(first);
  if (re !== start.re || im !== start.im || zoom !== start.zoom) {
    params.set('re', re);
    params.set('im', im);
    params.set('zoom', zoom);
  }
  if (view.maxIter !== null) params.set('iter', String(view.maxIter));
  const c0 = initialC(def);
  if (def.type === 'julia' && (view.c.re !== c0.re || view.c.im !== c0.im)) {
    params.set('cre', String(view.c.re));
    params.set('cim', String(view.c.im));
  }
  const query = params.toString();
  return query && `?${query}`;
}

// Puts the view in the address of the page of this path, in place: no new history entry, and
// nothing for the router to do. Does nothing once the address is another page's.
export function replaceViewInAddress(path: string, search: string) {
  const page = `#/${path}`;
  const { hash } = window.location;
  if (hash.split('?')[0] !== page || hash === page + search) return;
  // The browser's own function, not one that Google Tag Manager may have put over it to count
  // address changes as page views
  History.prototype.replaceState.call(window.history, window.history.state, '', page + search);
}
