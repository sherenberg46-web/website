import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_NEW_ACCOUNT_TERMS as terms, leftToFreeAccount, newAccountFee, newAccountTerms,
} from '../lib/new-account.ts';

test('10 BYN ниже 50, от 50 бесплатно', () => {
  assert.deepEqual([1, 49, 49.99, 50, 50.01, 300].map((s) => newAccountFee(s, terms)), [10, 10, 10, 0, 0, 0]);
});

test('сколько осталось до бесплатного', () => {
  assert.deepEqual([20, 49, 49.5, 50, 80].map((s) => leftToFreeAccount(s, terms)), [30, 1, 1, 0, 0]);
});

test('условия берём с сервера, без них — обычные', () => {
  assert.deepEqual(newAccountTerms({ new_account_price_byn: 15, new_account_free_from_byn: 60 }), { price: 15, freeFrom: 60 });
  assert.deepEqual(newAccountTerms({}), terms);
  assert.deepEqual(newAccountTerms(null), terms);
});
