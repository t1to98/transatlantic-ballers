export const categories = ['FG%', '3PM', 'FT%', 'PTS', 'REB', 'AST', 'STL', 'BLK'] as const;
import {leagueId} from './request.mjs';
export {request} from './request.mjs';
export const rosterBase = `https://www.fantrax.com/fantasy/league/${leagueId}/team/roster`;
const aliases: Record<string,string> = { '3PTM': '3PM', ST: 'STL' };

interface Side { teamName: string; teamId: string; gamesPlayed: number }
interface Stat { value: number; display?: string }
interface Category { shortName: string; away: Stat; home: Stat }
interface Match {away: Side; home: Side; categories: Category[]}

export function normalize(raw: string, expectedPeriod?: number) {
  const payload = JSON.parse(raw);
  if (!Number.isInteger(payload.period) || payload.period < 1 ||
      (expectedPeriod !== undefined && payload.period !== expectedPeriod))
    throw new Error('Unexpected scoring period');
  if (!Array.isArray(payload.matchups) || payload.matchups.length !== 6)
    throw new Error('Expected six matchups');
  const seen = new Set<string>();
  const teams = (payload.matchups as Match[]).flatMap(match => (['away','home'] as const).map(side => {
    const {teamName, teamId, gamesPlayed} = match[side];
    if (typeof teamId !== 'string' || !teamId || seen.has(teamId) || typeof teamName !== 'string' || !teamName ||
        !Number.isInteger(gamesPlayed) || gamesPlayed < 0) throw new Error('Invalid team line');
    seen.add(teamId);
    // Before tipoff Fantrax sends {} for every category on an unused side.
    // Never infer zero from a partial box score or from a team with games.
    const idle = gamesPlayed === 0 && match.categories.every(category => {
      const stat = category[side];
      return stat && !Array.isArray(stat) && typeof stat === 'object' &&
        (stat.value === 0 || (stat.value == null && !stat.display));
    });
    const totals: Record<string,number> = {};
    for (const category of match.categories) {
      const key = aliases[category.shortName] ?? category.shortName;
      const value = idle ? 0 : category[side]?.value;
      if (key in totals || !Number.isFinite(value) || value < 0 ||
          (key.endsWith('%') ? value > 1 : !Number.isInteger(value))) throw new Error('Invalid category ' + key + ' for ' + teamId + ' in week ' + payload.period);
      totals[key] = value;
    }
    if (Object.keys(totals).length !== 8 || categories.some(key => !(key in totals)))
      throw new Error('Unexpected scoring categories');
    return {teamId, teamName, gamesPlayed, totals};
  }));
  return {period: payload.period as number, teams};
}


type Week = ReturnType<typeof normalize>;
export function validateReplacement(week: Week, baseline: Week, old?: Week) {
  const signature = (w: Week) => w.teams.map(t => t.teamId).sort().join(',');
  if (signature(week) !== signature(baseline))
    throw Error('Unexpected participants in week ' + week.period);
  if (old && week.teams.some(t => !t.gamesPlayed && old.teams.some(o => o.teamId === t.teamId && o.gamesPlayed > 0)))
    throw Error('Refusing empty replacement for week ' + week.period);
}
