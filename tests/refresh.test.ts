import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {normalize, validateReplacement} from '../src/lib/fantrax.ts';
import {standings} from '../src/lib/rankings.ts';

const raw = readFileSync('data/2026-27/raw/week-1.json','utf8');
const played = normalize(raw);
function blank() {
  const data = JSON.parse(raw);
  const side = data.matchups[0];
  side.away.gamesPlayed = 0;
  for (const category of side.categories) category.away = {};
  return data;
}
test('pre-tipoff blanks contribute no attempts or percentage rank', () => {
  const week = normalize(JSON.stringify(blank()));
  const row = standings([week])[0];
  assert.equal(row.gp, 0);
  assert.equal(row.totals[0], null);
  assert.equal(row.totals[2], null);
  assert.equal(row.byTotal.rank, null);
  assert.deepEqual(week.teams[1], played.teams[1]);
  validateReplacement(week, played);
  assert.throws(() => validateReplacement(week, played, played), /empty replacement/);
});
test('missing stats after play, partial lines and missing categories fail closed', () => {
  const data = blank();
  const side = data.matchups[0];
  side.away.gamesPlayed = 1;
  assert.throws(() => normalize(JSON.stringify(data)), /Invalid category FG%/);
  side.away.gamesPlayed = 0;
  side.categories[3].away = {value: 10};
  assert.throws(() => normalize(JSON.stringify(data)), /Invalid category/);
  side.categories.pop();
  assert.throws(() => normalize(JSON.stringify(data)));
});

import {mergeLive} from '../src/lib/live.ts';
test('live rollover refreshes both weeks atomically and rejects stale or malformed responses', () => {
  const saved = [played];
  const previous = JSON.parse(raw);
  const current = {...blank(), period: 2};
  const weeks = mergeLive(saved, {current, previous});
  assert.equal(weeks.length, 2);
  assert.equal(saved.length, 1);
  assert.throws(() => mergeLive(weeks, {current: previous, previous: null}));
  assert.throws(() => mergeLive(saved, {current, previous: blank()}));
  assert.throws(() => mergeLive(saved, {current: {...current, period: 3}, previous}));
  current.matchups[0].away.teamId = 'another';
  assert.throws(() => mergeLive(saved, {current, previous}), /participants/);
});

import {scoringWeeks} from '../src/lib/live.ts';
test('empty rollover keeps the last results until games start without losing the open period',()=>{
  const next={...played,period:2,teams:played.teams.map(t=>({...t,gamesPlayed:0}))};
  const weeks=[played,next];
  assert.deepEqual(scoringWeeks(weeks),[played]);
  assert.equal(weeks.length,2);
  assert.deepEqual(scoringWeeks([next]),[next]);
  next.teams[1].gamesPlayed=1;
  assert.deepEqual(scoringWeeks(weeks),weeks);
});
