const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateTicketPrice } = require('../lib/calculator');

test('typical 1: regular buyer with no discounts gets standard category and 5% fee', () => {
  const result = calculateTicketPrice({
    basePrice: 1000,
    quantity: 2,
    buyerType: 'regular',
    daysBefore: 10,
  });
  assert.strictEqual(result.pricePerTicket, 1050);
  assert.strictEqual(result.serviceFee, 100);
  assert.strictEqual(result.total, 2100);
  assert.deepStrictEqual(result.discountsApplied, []);
  assert.strictEqual(result.category, 'standard');
});

test('typical 2: student buyer (-20%) gets saver category', () => {
  const result = calculateTicketPrice({
    basePrice: 1000,
    quantity: 3,
    buyerType: 'student',
    daysBefore: 10,
  });
  assert.strictEqual(result.pricePerTicket, 840);
  assert.strictEqual(result.total, 2520);
  assert.deepStrictEqual(result.discountsApplied, ['student (-20%)']);
  assert.strictEqual(result.category, 'saver');
});

test('typical 3: senior + early bird + group stacks all three discounts', () => {
  const result = calculateTicketPrice({
    basePrice: 10000,
    quantity: 10,
    buyerType: 'senior',
    daysBefore: 45,
  });
  // 10000 * 0.7 * 0.85 * 0.9 = 5355; + 5% fee = 5622.75 per ticket
  assert.strictEqual(result.discountedTicketPrice, 5355);
  assert.strictEqual(result.pricePerTicket, 5622.75);
  assert.strictEqual(result.total, 56227.5);
  assert.strictEqual(result.discountPercent, 46.45);
  assert.strictEqual(result.category, 'super-saver');
});

test('boundary 1: 29 days before and 9 tickets triggers neither early bird nor group', () => {
  const result = calculateTicketPrice({
    basePrice: 1000,
    quantity: 9,
    buyerType: 'regular',
    daysBefore: 29,
  });
  assert.deepStrictEqual(result.discountsApplied, []);
  assert.strictEqual(result.total, 9450);
  assert.strictEqual(result.category, 'standard');
});

test('boundary 2: exactly 30 days before triggers early bird (-15%)', () => {
  const result = calculateTicketPrice({
    basePrice: 1000,
    quantity: 1,
    buyerType: 'regular',
    daysBefore: 30,
  });
  assert.deepStrictEqual(result.discountsApplied, ['early_bird (-15%)']);
  assert.strictEqual(result.pricePerTicket, 892.5);
  assert.strictEqual(result.category, 'saver');
});

test('boundary 3: exactly 10 tickets triggers group discount (-10%)', () => {
  const result = calculateTicketPrice({
    basePrice: 1000,
    quantity: 10,
    buyerType: 'regular',
    daysBefore: 5,
  });
  assert.deepStrictEqual(result.discountsApplied, ['group_10+ (-10%)']);
  assert.strictEqual(result.total, 9450);
  assert.strictEqual(result.category, 'saver');
});

test('boundary 4: senior alone reaches exact 30% threshold for super-saver', () => {
  const result = calculateTicketPrice({
    basePrice: 5000,
    quantity: 1,
    buyerType: 'senior',
    daysBefore: 5,
  });
  assert.strictEqual(result.discountPercent, 30);
  assert.strictEqual(result.total, 3675);
  assert.strictEqual(result.category, 'super-saver');
});