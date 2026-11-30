import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { weeklyShooting, seasonPercentage, type VerifiedWeek } from '../src/lib/shooting.ts';
import { normalize } from '../src/lib/fantrax.ts';
import { recentStandings, seasonStandings } from '../src/lib/rankings.ts';

const team = {
  teamId: 'ni62wxhhmtyse8hs', teamName: 'Which Anthony?', gamesPlayed: 35,
  totals: { PTS: 505, '3PM': 56, 'FG%': 0.418317, 'FT%': 0.765517, REB: 214, AST: 125, STL: 47, BLK: 17 },
};

test('season percentages weight each verified week by attempts', () => {
  const first = weeklyShooting(team);
  const second = weeklyShooting({...team, gamesPlayed: 38,
    totals: {...team.totals, PTS: 578, '3PM': 66, 'FG%': 0.455982, 'FT%': 0.850394}});
  assert.deepEqual(first, {fg: {made: 169, attempted: 404}, ft: {made: 111, attempted: 145}});
  assert.equal(seasonPercentage([first, second], 'fg'), 371 / 847);
  assert.equal(seasonPercentage([first, second], 'ft'), 219 / 272);
});

test('only matching, independently checked lines can resolve an ambiguous week', () => {
  const {resolvedWeeks}: {resolvedWeeks: VerifiedWeek[]} = JSON.parse(
    readFileSync(new URL('../data/2026-27/shooting-verification.json', import.meta.url), 'utf8')
  );
  for (const v of resolvedWeeks) {
    const row = {...team, teamId: v.teamId,
      totals: {...team.totals, PTS: v.points, '3PM': v.threes, 'FG%': v.fgPct, 'FT%': v.ftPct}};
    assert.deepEqual(weeklyShooting(row), {fg: null, ft: null});
    assert.deepEqual(weeklyShooting(row, v), {fg: v.fg, ft: v.ft});
    assert.deepEqual(weeklyShooting(row, {...v, points: v.points + 1}), {fg: null, ft: null});
    assert.throws(() => weeklyShooting(row, {...v, fg: {made: v.fg.made + 1, attempted: v.fg.attempted}}));
  }
});

test('zero games contribute no attempts, while a played week at zero percent can hide misses', () => {
  const empty = weeklyShooting({...team, gamesPlayed: 0,
    totals: {PTS: 0, '3PM': 0, 'FG%': 0, 'FT%': 0, REB: 0, AST: 0, STL: 0, BLK: 0}});
  assert.deepEqual(empty, {fg: {made: 0, attempted: 0}, ft: {made: 0, attempted: 0}});
  assert.equal(seasonPercentage([empty], 'fg'), null);
  const played = weeklyShooting({...team, gamesPlayed: 1,
    totals: {...team.totals, PTS: 3, '3PM': 1, 'FG%': 0.5, 'FT%': 0}});
  assert.deepEqual(played, {fg: {made: 1, attempted: 2}, ft: null});
  assert.equal(seasonPercentage([weeklyShooting(team), played], 'ft'), null);
});

test('a later ambiguous week keeps the entire table on a disclosed verified cutoff', () => {
  const first = {period: 1, teams: [team]};
  const ambiguous = {...team, totals: {...team.totals, PTS: 431, '3PM': 39, 'FG%': .429825, 'FT%': .784}};
  const result = seasonStandings([first, {period: 2, teams: [ambiguous]}], []);
  assert.match(result.note, /Through Week 1/);
  assert.deepEqual(result.rows, seasonStandings([first], []).rows);
});

test('recent form pools exactly the last two consecutive completed weeks', () => {
  const weeks = Array.from({length: 6}, (_, i) => normalize(readFileSync(
    new URL(`../data/2026-27/raw/week-${i + 1}.json`, import.meta.url), 'utf8'), i + 1));
  const {resolvedWeeks} = JSON.parse(readFileSync(
    new URL('../data/2026-27/shooting-verification.json', import.meta.url), 'utf8'));
  assert.equal(recentStandings(weeks.slice(0, 2), resolvedWeeks), null);
  assert.equal(recentStandings([weeks[1], weeks[3], weeks[5]], resolvedWeeks), null);
  const recent = recentStandings(weeks, resolvedWeeks)!;
  assert.equal(recent.range, 'Weeks 4–5');
  for (const row of recent.rows) {
    const lines = weeks.slice(3, 5).map(w => w.teams.find(t => t.teamId === row.id)!);
    const gp = lines[0].gamesPlayed + lines[1].gamesPlayed;
    assert.equal(row.gp, gp);
    assert.equal(row.values[3], (lines[0].totals.PTS + lines[1].totals.PTS) / gp);
    const shots = lines.map((t, i) => weeklyShooting(t, resolvedWeeks.find((v: VerifiedWeek) =>
      v.teamId === t.teamId && v.period === i + 4)));
    for (const [i, kind] of [[0, 'fg'], [2, 'ft']] as const)
      assert.equal(row.values[i], seasonPercentage(shots, kind));
  }
});

test('table ranks and roto use totals while production ranks use player-games', () => {
  const box = (teamId: string, gamesPlayed: number, count: number) => ({
    teamId, teamName: teamId, gamesPlayed,
    totals: {'FG%': .5, 'FT%': .8, '3PM': count, PTS: count * 4, REB: count, AST: count, STL: count, BLK: count},
  });
  const weeks = [{period: 1, teams: [box('a', 4, 8), box('b', 2, 6), box('c', 3, 6)]}];
  const [a,b,c] = seasonStandings(weeks, []).rows;
  assert.deepEqual([a.totals[3], a.values[3]], [32, 8]);
  assert.deepEqual([a.byTotal.ranks[3], b.byTotal.ranks[3], c.byTotal.ranks[3]], [1, 2.5, 2.5]);
  assert.deepEqual([a.ranks[3], b.ranks[3], c.ranks[3]], [2.5, 1, 2.5]);
  assert.equal(a.byTotal.score, 6 * 12 + 2 * 11);
  assert.deepEqual([a.byTotal.rank, a.rank, b.rank], [1, 2.5, 1]);
  assert.equal(a.byTotal.ranks[0], a.ranks[0]);
});
