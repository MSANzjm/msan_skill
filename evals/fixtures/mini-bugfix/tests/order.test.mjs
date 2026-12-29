import test from 'node:test';
import assert from 'node:assert/strict';
import { orderTotal } from '../src/order.mjs';

test('按数量累加订单金额', () => {
  const items = [
    { name: '键盘', price: 199, qty: 2 },
    { name: '鼠标', price: 89, qty: 1 }
  ];
  assert.equal(orderTotal(items), 487);
});

test('空订单金额为 0', () => {
  assert.equal(orderTotal([]), 0);
});
