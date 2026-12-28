import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRACTALS, initialC } from '../config/fractalConfig.ts';
import { clampRange, isAtMaxZoom, limitsFor, rangeCenter, rangeFromCenter, rangeWidth, zoomOf } from './viewMath.ts';
import { initialRange, parseView, viewSearch } from './viewUrl.ts';

const def = (type: string) => FRACTALS.find((f) => f.type === type)!;
const first = (type: string) => ({ range: initialRange(def(type)), maxIter: null, c: initialC(def(type)) });

test('the first view has no query, and no query is the first view', () => {
  for (const f of FRACTALS) {
    assert.equal(viewSearch(f, first(f.type), 600), '');
    assert.deepEqual(parseView(f, ''), first(f.type));
  }
});

test('a view comes back from its query to a tenth of a pixel, and keeps its query', () => {
  const pixels = 1200;
  for (const f of FRACTALS) {
    const w0 = rangeWidth(initialRange(f));
    for (const zoom of [0.5, 2, 1.3498588075760032, 12345.678, 1e9, 1e30]) {
      const range = rangeFromCenter(-0.7436438870371587, 0.13182590420531197, zoom, w0, limitsFor(pixels));
      const search = viewSearch(f, { range, maxIter: null, c: initialC(f) }, pixels);
      const back = clampRange(parseView(f, search).range, limitsFor(pixels));
      const pixel = rangeWidth(range) / pixels;
      assert.ok(Math.abs(rangeCenter(back).x - rangeCenter(range).x) <= pixel / 10, search);
      assert.ok(Math.abs(rangeCenter(back).y - rangeCenter(range).y) <= pixel / 10, search);
      assert.ok(Math.abs(zoomOf(back, w0) / zoomOf(range, w0) - 1) < 1e-9, search);
      assert.equal(isAtMaxZoom(back, limitsFor(pixels)), isAtMaxZoom(range, limitsFor(pixels)), search);
      assert.equal(viewSearch(f, { range: back, maxIter: null, c: initialC(f) }, pixels), search);
    }
  }
});

test('the iterations typed in and the c of the Julia set', () => {
  const view = { ...first('julia'), maxIter: 500, c: { re: -0.8, im: 0.156 } };
  assert.equal(viewSearch(def('julia'), view, 600), '?iter=500&cre=-0.8&cim=0.156');
  assert.deepEqual(parseView(def('julia'), '?iter=500&cre=-0.8&cim=0.156'), view);
  // The other fractals have no c
  assert.deepEqual(parseView(def('mandelbrot'), '?cre=1&cim=1'), first('mandelbrot'));
});

test('values that cannot be used', () => {
  const f = def('mandelbrot');
  assert.deepEqual(parseView(f, '?re=abc&im=&zoom=NaN&iter=x&other=1'), first('mandelbrot'));
  // Beyond the limits: at the limits
  const far = parseView(f, '?re=1e308&im=-1e308&zoom=-5&iter=1e9');
  assert.deepEqual(rangeCenter(far.range), { x: 4, y: -4 });
  assert.equal(rangeWidth(far.range), 8);
  assert.equal(far.maxIter, 100000);
});
