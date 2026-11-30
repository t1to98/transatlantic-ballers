import type { standings } from '../lib/rankings';

export type TeamRow = ReturnType<typeof standings>[number];

export function rankTierClass(rank: number | null) {
  return rank === null ? '' : 'tier' + Math.min(3, Math.ceil(rank / 3) - 1);
}

const source = document.querySelector<HTMLScriptElement>('#data')!;
export const periodNumbers: number[] = JSON.parse(source.dataset.weeks!);
export const [seasonRows, ...weeklyRows]: TeamRow[][] = JSON.parse(source.textContent!);
export const rowsByPeriod = new Map<string, TeamRow[]>([['season', seasonRows],
  ...periodNumbers.map((week, i) => [String(week), weeklyRows[i]] as const)]);
const recent = document.querySelector('#recent-rows');
if (recent) rowsByPeriod.set('recent', JSON.parse(recent.textContent!));
export const rosterBase = source.dataset.rosterBase!;
