import {mergeLive} from '../lib/live';
import {recentStandings, seasonStandings, standings} from '../lib/rankings';
import verification from '../../data/2026-27/shooting-verification.json';

const status = document.querySelector<HTMLElement>('#refresh-status')!;
const check = document.querySelector<HTMLElement>('#live-check')!;
const stamp = document.querySelector<HTMLTimeElement>('footer time')!;
const savedAt = Date.parse(stamp.dateTime);
const hour = 3600000;
const format = (time: number) => new Date(time).toLocaleString('en-US', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  timeZone: 'America/New_York', timeZoneName: 'short',
});

async function monitor() {
  try {
    const res = await fetch('https://api.github.com/repos/t1to98/transatlantic-ballers/actions/workflows/backfill.yml/runs?per_page=1&status=completed', {signal: AbortSignal.timeout(5000)});
    const [run] = (await res.json()).workflow_runs;
    status.textContent = run.conclusion !== 'success' ? 'Scheduled refresh failed.'
      : Date.now() - Date.parse(run.updated_at) > 3 * hour ? 'Scheduled refresh is overdue.' : '';
  } catch {
    status.textContent = Date.now() - savedAt > 3 * hour ? 'Could not verify the scheduled refresh.' : '';
  }
  status.hidden = !status.textContent;
}

function install(weeks: ReturnType<typeof mergeLive>) {
  const season = seasonStandings(weeks, verification.resolvedWeeks);
  const recent = recentStandings(weeks, verification.resolvedWeeks);
  const rows = [season.rows, ...weeks.map(w => standings([w]))];
  const data = document.querySelector<HTMLScriptElement>('#data')!;
  const option = (id: string) => document.querySelector<HTMLButtonElement>('[data-period="'+id+'"]');
  const latest = weeks.at(-1)!.period;
  if (!option(String(latest))) {
    const first = option(String(latest - 1))!;
    const next = first.cloneNode(true) as HTMLButtonElement;
    next.dataset.period = String(latest);
    next.dataset.label = 'Week ' + latest;
    next.firstChild!.textContent = next.dataset.label;
    first.before(next);
    first.dataset.relative = 'Last Week';
    first.querySelector('small')!.textContent = 'Last Week';
    const older = option(String(latest - 2));
    if (older) {
      delete older.dataset.relative;
      older.querySelector('small')?.remove();
    }
  }
  option('season')!.dataset.note = season.note;
  if ('weekCount' in season) data.dataset.seasonWeekCount = String(season.weekCount);
  if (recent && option('recent')) {
    document.querySelector('#recent-rows')!.textContent = JSON.stringify(recent.rows);
    option('recent')!.dataset.note = recent.range + '.' + (recent.rows.some(row => row.score === null)
      ? ' Some shooting totals are awaiting verification. Overall ranks need all eight categories.' : '');
  }
  data.dataset.weeks = JSON.stringify(weeks.map(w => w.period));
  data.textContent = JSON.stringify(rows);
}

export async function refresh() {
  if (import.meta.env.DEV || !location.hostname.endsWith('.vercel.app')) return;
  void monitor();
  setInterval(monitor, 30 * 60000);
  let asOf = savedAt;
  if (Date.now() - savedAt > 15 * 60000 || location.search.includes('refresh=1')) {
    check.textContent = 'Checking Fantrax…';
    try {
      const response = await fetch('/api/live', {signal: AbortSignal.timeout(6000)});
      if (!response.ok) throw Error('Fantrax HTTP ' + response.status);
      const result = await response.json();
      if (!Number.isFinite(result.checkedAt) || result.checkedAt < savedAt || Date.now() - result.checkedAt > 10 * 60000)
        throw Error('Outdated response');
      const saved = JSON.parse(document.querySelector('#saved-weeks')!.textContent!);
      install(mergeLive(saved, result));
      asOf = result.checkedAt;
      check.textContent = 'Fantrax checked ' + format(asOf) + '.';
    } catch (error) {
      console.error('Using saved Fantrax scores', error);
      check.textContent = 'Live check failed. Showing saved scores from ' + format(savedAt) + '.';
    }
  }
  setInterval(() => {
    if (Date.now() - asOf > hour) check.textContent = 'Showing scores from ' + format(asOf) + '. Refresh for the latest.';
  }, 60000);
}
