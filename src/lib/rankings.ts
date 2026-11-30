import {categories, normalize} from './fantrax.ts';
import {seasonPercentage, weeklyShooting, type VerifiedWeek} from './shooting.ts';
type Week = ReturnType<typeof normalize>;
const shortNames: Readonly<Record<string, string>> = {
  '514rus2omtzxouai': 'Fowl',
  'zagz2tzimtwzkgnz': 'Pritch',
  'gs2i56odmtvppxzv': 'LaMeloship',
  'tkwzhf4fmtx0u4jr': 'Durant',
  'gitafl16mu1g3xog': 'neilanalien',
  '8ygqjx60muhjasjk': 'Communist',
  'ni62wxhhmtyse8hs': 'Anthony?',
  'ajj9g0wqmty78a4z': 'Stationary',
  '8k4hbuhomu7d2dsv': 'Air Apparent',
  'nq4m0yshmu01xvyb': 'noemontez',
  'tpvz7olmmtwwo3wx': 'BoardMan',
  '2r8t9jurmtvrepo2': 'Austin C',
};
function ranks(values:(number|null)[]) {
  return values.map(v => v===null ? null : 1+values.filter(n=>n!==null && n>v).length+(values.filter(n=>n===v).length-1)/2);
}
function rankCategories(rows: (number | null)[][], multiWeek: boolean) {
  const columns = categories.map((_, i) => {
    const values = rows.map(row => row[i]);
    return multiWeek && values.includes(null) ? values.map(() => null) : ranks(values);
  });
  const complete = columns.every(column => !column.includes(null));
  const scores = rows.map((_, i) => complete ? columns.reduce((sum, column) => sum + 13 - column[i]!, 0) : null);
  const overall = ranks(scores);
  return rows.map((_, i) => ({ ranks: columns.map(column => column[i]), score: scores[i], rank: overall[i] }));
}
export function standings(weeks:Week[], verified:VerifiedWeek[] = []) {
  const rows=weeks.at(-1)!.teams.map(team=>{
    const history=weeks.map(w=>w.teams.find(t=>t.teamId===team.teamId)!);
    const gp=history.reduce((s,t)=>s+t.gamesPlayed,0);
    const shooting=weeks.length>1 ? history.map((t,i)=>weeklyShooting(t,
      verified.find(v=>v.period===weeks[i].period && v.teamId===t.teamId))) : [];
    const totals=categories.map(c=>{
      if (!c.endsWith('%')) return history.reduce((s,t)=>s+t.totals[c],0);
      if (!gp) return null;
      if (weeks.length===1) return team.totals[c];
      return seasonPercentage(shooting,c==='FG%'?'fg':'ft');
    });
    const values = totals.map((total, i) => total === null || !gp ? null :
      categories[i].endsWith('%') ? total : total / gp);
    return { id: team.teamId, name: shortNames[team.teamId] ?? team.teamName, gp, totals, values };
  });
  const production = rankCategories(rows.map(row => row.values), weeks.length > 1);
  const byTotal = rankCategories(rows.map(row => row.totals), weeks.length > 1);
  return rows.map((row, i) => ({ ...row, ...production[i], byTotal: byTotal[i] }));
}

// Keep every category and GP on the same cutoff when a newer box score
// cannot yet yield exact shooting totals.
export function seasonStandings(weeks: Week[], verified: VerifiedWeek[]) {
  const current = standings(weeks, verified);
  if (current.every(team => team.score !== null)) return { rows: current, note: '' };
  for (let count = weeks.length - 1; count > 0; count--) {
    const previous = standings(weeks.slice(0, count), verified);
    if (previous.every(team => team.score !== null)) {
      const cutoff = weeks[count - 1].period;
      return { rows: previous, note: `Through Week ${cutoff}. Later shooting totals are awaiting verification.` };
    }
  }
  return { rows: current, note: 'Some shooting totals are awaiting verification. Overall ranks need all eight categories.' };
}

export function recentStandings(weeks: Week[], verified: VerifiedWeek[]) {
  // Only compare the two consecutive, completed periods immediately before the open week.
  const window = weeks.slice(-3);
  if (window.length !== 3) return null;
  const [first, second, current] = window;
  if (first.period + 1 !== second.period || second.period + 1 !== current.period) return null;
  const rows = standings([first, second], verified);
  return { rows, range: `Weeks ${first.period}–${second.period}` };
}
