import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  gradeSquad,
  parseSquad,
  emailDraft,
  seasonRace,
  aboveModelTotal,
} from './wow-logic.js';
import { portfolio } from './portfolio.js';
const pool = [1, 2, 3].map((player_id) => ({ player_id, predicted_value_eur: 10000000 }));
const picks = (offer) => pool.map((p) => ({ id: p.player_id, offer }));
const audit = JSON.parse(readFileSync(new URL('../public/data/audit.json', import.meta.url)));
const galaxy = JSON.parse(readFileSync(new URL('../public/data/wow.json', import.meta.url)));
test('director requires exactly three distinct known players', () => {
  assert.equal(gradeSquad(picks(1e7), pool).valid, true);
  for (const x of [null, {}, [null, null, null]])
    assert.equal(gradeSquad(x, pool).valid, false);
  assert.equal(gradeSquad(picks(1e7).slice(0, 2), pool).valid, false);
  assert.equal(
    gradeSquad(
      [
        { id: 1, offer: 1e6 },
        { id: 1, offer: 1e6 },
        { id: 2, offer: 1e6 },
      ],
      pool,
    ).valid,
    false,
  );
  assert.equal(
    gradeSquad([{ id: 999, offer: 1e6 }, ...picks(1e7).slice(1)], pool).valid,
    false,
  );
});
test('budget and safe positive proposed-fee constraints are enforced', () => {
  for (const cost of [0, NaN, Infinity, -1, 100000.1, 1e9])
    assert.equal(gradeSquad(picks(cost), pool).valid, false);
  assert.equal(gradeSquad(picks(4e7), pool).valid, false);
});
test('heuristic grade thresholds map to all five declared bands', () => {
  for (const [fee, grade] of [
    [7e6, 'Genius'],
    [9e6, 'Smart business'],
    [1e7, 'Balanced'],
    [13e6, 'Risky'],
    [20e6, 'Sacked'],
  ])
    assert.equal(gradeSquad(picks(fee), pool).grade, grade);
});
test('share payload restores only a valid budget-compliant squad', () => {
  assert.deepEqual(parseSquad(JSON.stringify(picks(1e7)), pool), picks(1e7));
  for (const x of [
    'null',
    '{}',
    'no-json',
    '[]',
    'x'.repeat(1201),
    JSON.stringify(picks(5e7)),
  ])
    assert.deepEqual(parseSquad(x, pool), []);
});
test('supplied analyst contact links are active and missing résumé stays a placeholder', () => {
  assert.ok(emailDraft(portfolio.email).startsWith(`mailto:${portfolio.email}?`));
  assert.equal(portfolio.linkedin, 'https://www.linkedin.com/in/piyush-kumar-48ba6344a/');
  assert.equal(portfolio.github, 'https://github.com/piyyushkumar27');
  assert.equal(portfolio.resume, '');
  assert.equal(emailDraft('not an address'), null);
  assert.ok(emailDraft('test@example.com').startsWith('mailto:test@example.com?'));
  assert.ok(Object.values(portfolio.skillRatings).every((x) => x === null));
});
test('time machine ranks exactly the observed season membership', () => {
  for (const s of [2012, 2018, 2025]) {
    const r = seasonRace(audit.clubSeasons, s);
    assert.equal(r.length, 20);
    assert.ok(r.every((x) => x.season === s));
    for (let i = 1; i < r.length; i++)
      assert.ok(
        (r[i - 1].known_recorded_spend_eur ?? -1) >= (r[i].known_recorded_spend_eur ?? -1),
      );
  }
});
test('money counter is only positive gaps on scored records', () => {
  assert.equal(
    aboveModelTotal([
      { score_status: 'eligible_value_gap', transfer_fee: 100, predicted_value_eur: 60 },
      { score_status: 'eligible_value_gap', transfer_fee: 10, predicted_value_eur: 50 },
      { score_status: 'unknown_fee', transfer_fee: 1000, predicted_value_eur: 1 },
    ]),
    40,
  );
  assert.ok(aboveModelTotal(audit.transfers) > 0);
});
test('galaxy groups every movement once and reconciles to calendar-2025 source fees', () => {
  assert.equal(galaxy.movements, 384);
  assert.equal(
    galaxy.flows.reduce((s, r) => s + r.movements, 0),
    384,
  );
  assert.equal(
    galaxy.flows.reduce((s, r) => s + (r.known_fees_eur ?? 0), 0),
    audit.transfers.reduce((s, r) => s + (r.transfer_fee ?? 0), 0),
  );
  const ids = new Set(galaxy.nodes.map((n) => n.id));
  assert.equal(ids.size, 11);
  assert.ok(galaxy.flows.every((f) => ids.has(f.from) && ids.has(f.to)));
});
