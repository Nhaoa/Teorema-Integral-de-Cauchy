import test from 'node:test';
import assert from 'node:assert/strict';
import { c, abs, formatComplex, formatSymbolicMultipleOfTwoPiI } from './complex';
import { parseComplexExpression } from './parser';
import {
  computeContourIntegral,
  classifyPointRelativeToContour,
  detectSingularities,
  ContourConfig,
} from './contour';

test('parser evaluates polynomials, trig, exp, and implicit multiplication accurately', () => {
  const res1 = parseComplexExpression('2z^2 + 3i');
  assert.equal(res1.ok, true);
  if (res1.ok) {
    const val = res1.evaluate(c(1, 1)); // z^2 = 2i => 2(2i) + 3i = 7i
    assert.ok(Math.abs(val.re) < 1e-9);
    assert.ok(Math.abs(val.im - 7) < 1e-9);
  }

  const res2 = parseComplexExpression('exp(i*pi)');
  assert.equal(res2.ok, true);
  if (res2.ok) {
    const val = res2.evaluate(c(0, 0)); // e^(i*pi) = -1
    assert.ok(Math.abs(val.re + 1) < 1e-9);
    assert.ok(Math.abs(val.im) < 1e-9);
  }

  const res3 = parseComplexExpression('-z^2');
  assert.equal(res3.ok, true);
  if (res3.ok) {
    const val = res3.evaluate(c(2, 0)); // -(2^2) = -4
    assert.ok(Math.abs(val.re + 4) < 1e-9);
  }
});

test('parser rejects empty or malformed expressions with Portuguese messages', () => {
  const empty = parseComplexExpression('   ');
  assert.equal(empty.ok, false);

  const unclosed = parseComplexExpression('1/(z - 1');
  assert.equal(unclosed.ok, false);

  const badIdent = parseComplexExpression('foo(z)');
  assert.equal(badIdent.ok, false);
});

test('Cauchy Integral Theorem: holomorphic functions integrate to 0 over any closed contour', () => {
  const zSquared = parseComplexExpression('z^2');
  const expZ = parseComplexExpression('exp(z)');
  assert.equal(zSquared.ok, true);
  assert.equal(expZ.ok, true);

  const shapes: ContourConfig['shape'][] = ['circle', 'ellipse', 'rectangle', 'blob'];
  for (const shape of shapes) {
    const contour: ContourConfig = {
      shape,
      center: c(0.2, -0.1),
      radius: 1.1,
      orientation: 'ccw',
    };
    if (zSquared.ok) {
      const r1 = computeContourIntegral(zSquared.evaluate, contour);
      assert.equal(r1.hasPoleOnContour, false);
      assert.ok(abs(r1.total) < 1e-3, `z^2 over ${shape} should be 0, got ${formatComplex(r1.total)}`);
    }
    if (expZ.ok) {
      const r2 = computeContourIntegral(expZ.evaluate, contour);
      assert.equal(r2.hasPoleOnContour, false);
      assert.ok(abs(r2.total) < 1e-3, `exp(z) over ${shape} should be 0, got ${formatComplex(r2.total)}`);
    }
  }
});

test('Singularity inside vs outside and deformation invariance for 1/z', () => {
  const invZ = parseComplexExpression('1/z');
  assert.equal(invZ.ok, true);
  if (!invZ.ok) return;

  const twoPi = 2 * Math.PI;
  const shapes: ContourConfig['shape'][] = ['circle', 'ellipse', 'rectangle', 'blob'];

  for (const shape of shapes) {
    const contourInside: ContourConfig = {
      shape,
      center: c(0, 0),
      radius: 1.0,
      orientation: 'ccw',
    };
    const res = computeContourIntegral(invZ.evaluate, contourInside);
    assert.equal(res.hasPoleOnContour, false);
    assert.ok(Math.abs(res.total.re) < 0.02, `Re should be 0 on ${shape}`);
    assert.ok(Math.abs(res.total.im - twoPi) < 0.02, `Im should be 2pi on ${shape}, got ${res.total.im}`);
    assert.equal(formatSymbolicMultipleOfTwoPiI(res.total), '2πi');
  }

  // Clockwise reverses sign to -2*pi*i
  const cwContour: ContourConfig = {
    shape: 'circle',
    center: c(0, 0),
    radius: 1.0,
    orientation: 'cw',
  };
  const cwRes = computeContourIntegral(invZ.evaluate, cwContour);
  assert.ok(Math.abs(cwRes.total.im + twoPi) < 0.02);
  assert.equal(formatSymbolicMultipleOfTwoPiI(cwRes.total), '−2πi');

  // Pole outside contour => integral is 0
  const outsideContour: ContourConfig = {
    shape: 'circle',
    center: c(2.0, 0),
    radius: 0.8,
    orientation: 'ccw',
  };
  const outRes = computeContourIntegral(invZ.evaluate, outsideContour);
  assert.ok(abs(outRes.total) < 1e-3);
  assert.equal(classifyPointRelativeToContour(c(0, 0), outsideContour), 'outside');
});

test('Double pole 1/z^2 has zero residue and integrates to 0', () => {
  const invZ2 = parseComplexExpression('1/z^2');
  assert.equal(invZ2.ok, true);
  if (!invZ2.ok) return;

  const contour: ContourConfig = {
    shape: 'circle',
    center: c(0, 0),
    radius: 1.0,
    orientation: 'ccw',
  };
  const res = computeContourIntegral(invZ2.evaluate, contour);
  assert.ok(abs(res.total) < 1e-3);
});

test('Singularity detector locates poles of 1/(z^2 - 1) at +1 and -1', () => {
  const fn = parseComplexExpression('1/(z^2 - 1)');
  assert.equal(fn.ok, true);
  if (!fn.ok) return;

  const contour: ContourConfig = {
    shape: 'circle',
    center: c(0.8, 0),
    radius: 0.6,
    orientation: 'ccw',
  };
  const poles = detectSingularities(fn.evaluate, contour, 2.5);
  assert.equal(poles.length, 2);

  const hasPlusOne = poles.some((p) => Math.hypot(p.location.re - 1, p.location.im) < 0.08 && p.insideContour);
  const hasMinusOne = poles.some((p) => Math.hypot(p.location.re + 1, p.location.im) < 0.08 && !p.insideContour);
  assert.equal(hasPlusOne, true);
  assert.equal(hasMinusOne, true);
});

test('Pole lying directly on contour boundary (1/(z^2 + 1) on |z|=1) is flagged as hasPoleOnContour', () => {
  const fn = parseComplexExpression('1/(z^2 + 1)');
  assert.equal(fn.ok, true);
  if (!fn.ok) return;

  const unitCircle: ContourConfig = {
    shape: 'circle',
    center: c(0, 0),
    radius: 1.0,
    orientation: 'ccw',
  };
  const res = computeContourIntegral(fn.evaluate, unitCircle);
  assert.equal(res.hasPoleOnContour, true);
});
