import test from 'node:test';
import assert from 'node:assert/strict';
import { meta, models, model, price, cost, cheapest, plans, plan, convert } from './index.js';

test('data is there', () => {
  assert.match(meta.version, /^\d{4}\.\d{1,2}\.\d{1,2}$/);
  assert.ok(models().length > 50);
  assert.ok(plans().length > 20);
});

test('lookup by key, id and case', () => {
  const m = models()[0];
  assert.equal(model(m.key), m);
  assert.equal(model(m.id.toUpperCase()), m);
  assert.equal(model('no-such-model'), undefined);
});

test('price and cost agree', () => {
  const m = models().find((x) => price(x)?.input && price(x)?.output);
  const p = price(m);
  const c = cost(m.key, { input: 2e6, output: 1e6 });
  assert.equal(c.currency, p.currency);
  assert.ok(Math.abs(c.total - (2 * p.input + p.output)) < 1e-6);
});

test('currency conversion round trip', () => {
  assert.ok(Math.abs(convert(convert(10, 'USD', 'CNY'), 'CNY', 'USD') - 10) < 1e-9);
  const m = models().find((x) => price(x)?.currency === 'CNY' && price(x)?.input);
  if (m) assert.equal(price(m, { currency: 'USD' }).currency, 'USD');
});

test('cheapest is sorted', () => {
  const list = cheapest({ limit: 5 });
  assert.equal(list.length, 5);
  for (let i = 1; i < list.length; i++) assert.ok(list[i].value >= list[i - 1].value);
});

test('plan lookup', () => {
  const p = plans()[0];
  assert.equal(plan(p.key), p);
});
