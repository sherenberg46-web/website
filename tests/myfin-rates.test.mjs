import assert from 'node:assert/strict';
import test from 'node:test';

// Каждый тест — свежий модуль: кэш курсов живёт в памяти модуля.
let n = 0;
const load = () => import(`../lib/myfin-rates.ts?case=${++n}`);

const minskToday = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Minsk', dateStyle: 'short' }).format(new Date());
const d = new Date(`${minskToday}T12:00:00Z`);
d.setUTCDate(d.getUTCDate() - 1);
const minskYesterday = d.toISOString().slice(0, 10);

const myfinPage = `<table>
<tr><td><a href="/bank/kursy_valjut_nbrb/usd">Доллар</a></td><td>3,0400</td><td></td><td>USD</td><td>1</td></tr>
<tr><td><a href="/bank/kursy_valjut_nbrb/rub">Рубль</a></td><td>3,6700</td><td></td><td>RUB</td><td>100</td></tr>
</table>`;

const nbrb = [
  { Cur_ID: 431, Date: `${minskYesterday}T00:00:00`, Cur_Abbreviation: 'USD', Cur_Scale: 1, Cur_OfficialRate: 3.0385 },
  { Cur_ID: 456, Date: `${minskYesterday}T00:00:00`, Cur_Abbreviation: 'RUB', Cur_Scale: 100, Cur_OfficialRate: 3.6645 },
  { Cur_ID: 451, Date: `${minskYesterday}T00:00:00`, Cur_Abbreviation: 'EUR', Cur_Scale: 1, Cur_OfficialRate: 3.5 },
];

function mockFetch(handlers) {
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    for (const [match, respond] of handlers) if (String(url).includes(match)) return respond(String(url));
    throw new Error('unexpected ' + url);
  };
  return calls;
}
const fail = () => { throw new Error('network down'); };
const okText = (body) => () => new Response(body, { status: 200 });
const okJson = (body) => () => Response.json(body);

test('Myfin works: today’s rate, NBRB is not asked', async () => {
  const calls = mockFetch([['myfin.by', okText(myfinPage)]]);
  const { getMyfinRates } = await load();
  const r = await getMyfinRates();
  assert.equal(r.date, minskToday);
  assert.deepEqual(r.rates.USD, { byn_scaled: 30400, units: 1 });
  assert.ok(!calls.some((u) => u.includes('nbrb.by')));
});

test('Myfin down, nothing in memory: yesterday’s official NBRB rate', async () => {
  const calls = mockFetch([['myfin.by', fail], ['api.nbrb.by', okJson(nbrb)]]);
  const { getMyfinRates } = await load();
  const r = await getMyfinRates();
  assert.equal(r.date, minskYesterday);
  assert.deepEqual(r.rates.USD, { byn_scaled: 30385, units: 1 });
  assert.deepEqual(r.rates.RUB, { byn_scaled: 36645, units: 100 });
  assert.ok(calls.some((u) => u.includes(`ondate=${minskYesterday}`)));
});

test('Myfin and NBRB both down, nothing in memory: no rate (as before)', async () => {
  mockFetch([['myfin.by', fail], ['api.nbrb.by', fail]]);
  const { getMyfinRates } = await load();
  assert.equal(await getMyfinRates(), null);
});

test('NBRB answer with an unexpected scale is rejected', async () => {
  const { parseNbrbRates } = await load();
  const bad = nbrb.map((x) => (x.Cur_Abbreviation === 'RUB' ? { ...x, Cur_Scale: 1 } : x));
  assert.equal(parseNbrbRates(bad, minskYesterday), null);
  assert.equal(parseNbrbRates({ not: 'array' }, minskYesterday), null);
  assert.ok(parseNbrbRates(nbrb, minskYesterday));
});
