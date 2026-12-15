import {normalize, validateReplacement} from './fantrax.ts';

type Week = ReturnType<typeof normalize>;
export function mergeLive(saved: Week[], response: {current: unknown; previous: unknown}) {
  const current = normalize(JSON.stringify(response.current));
  const latest = saved.at(-1)!.period;
  if (current.period < latest || current.period > latest + 1)
    throw Error('Unexpected live period');
  const weeks = saved.slice();
  const incoming = current.period > 1
    ? [normalize(JSON.stringify(response.previous), current.period - 1), current] : [current];
  for (const week of incoming) {
    validateReplacement(week, saved[0], saved[week.period - 1]);
    weeks[week.period - 1] = week;
  }
  return weeks;
}
