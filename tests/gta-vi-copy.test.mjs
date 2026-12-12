import assert from 'node:assert/strict';
import test from 'node:test';
import { gtaViCardCopy } from '../lib/gta-vi-copy.ts';

const editions = [
  { id: 2, linked_product_id: 90666, price_byn: 386, features: ['Grand Theft Auto VI', 'GTA+', 'Vintage Vice City'] },
  { id: 1, linked_product_id: 90665, price_byn: 314, features: ['Предзагрузка', 'GTA+'] },
  { id: 3, linked_product_id: 99, price_byn: 20, features: ['Другое издание'] },
];

for (const [id, price] of [[90665, 314], [90666, 386]]) {
  test(`clean both edition choices when opening ${id}; preserve identifiers and prices`, () => {
    const product = { id, price_byn: price, is_preorder: false, description: 'Предзаказ: Vintage Vice City, GTA+', canonical_id: 90665 };
    const result = gtaViCardCopy(product, editions);
    assert.doesNotMatch(result.product.description, /предзаказ|GTA\+|Vintage Vice City|предзагрузка/i);
    assert.equal(result.product.description.includes('Ultimate Edition'), id === 90666);
    const { description, ...unchanged } = result.product;
    const { description: original, ...expected } = product;
    assert.deepEqual(unchanged, expected);
    assert.deepEqual(result.editions.map(x => x.features), [
      ['Grand Theft Auto VI', 'Улучшение до Ultimate Edition'], ['Grand Theft Auto VI'], ['Другое издание'],
    ]);
    assert.deepEqual(result.editions.map(x => x.price_byn), [386, 314, 20]);
    assert.deepEqual(editions[1].features, ['Предзагрузка', 'GTA+']);
  });
}
test('does not change any other product', () => {
  const product = { id: 90700, description: 'Предзаказ' };
  const result = gtaViCardCopy(product, editions);
  assert.equal(result.product, product);
  assert.equal(result.editions, editions);
});
