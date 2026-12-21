import {mergeLive,scoringWeeks} from '../lib/live';
import {recentStandings, seasonStandings, standings} from '../lib/rankings';
import verification from '../../data/2026-27/shooting-verification.json';

import {periodNumbers, rowsByPeriod, weeklyRows} from './league-data';
import {refreshView} from './league';

const warning = document.querySelector<HTMLButtonElement>('#refresh-status')!;
const details = document.querySelector<HTMLElement>('#refresh-details')!;
const button = document.querySelector<HTMLButtonElement>('#refresh-scores')!;
const stamp = document.querySelector<HTMLTimeElement>('.refresh-info time')!;
const minute = 60000;
let weeks: ReturnType<typeof mergeLive> = JSON.parse(document.querySelector('#saved-weeks')!.textContent!);
let asOf = Date.parse(stamp.dateTime);
let backupIssue = '';
let liveIssue = '';

function displayStatus() {
  const date = new Date(asOf);
  const today = date.toDateString() === new Date().toDateString();
  stamp.dateTime = date.toISOString();
  stamp.title = date.toLocaleString();
  stamp.textContent = date.toLocaleString('en-US', {
    ...(!today && {month:'short',day:'numeric'}), hour:'numeric', minute:'2-digit',
  });
  const message = [liveIssue, backupIssue].filter(Boolean).join(' ');
  warning.hidden = !message;
  warning.title = message;
  warning.setAttribute('aria-label', message || 'Refresh warning');
  details.querySelector('span')!.textContent = message;
  if (!message && details.matches(':popover-open')) details.hidePopover();
}

warning.addEventListener('click', () => {
  const rect = warning.getBoundingClientRect();
  details.style.left = Math.max(8, Math.min(rect.left, innerWidth - 306)) + 'px';
  details.style.top = rect.bottom + 4 + 'px';
});

async function monitor() {
  try {
    const res = await fetch('https://api.github.com/repos/t1to98/transatlantic-ballers/actions/workflows/backfill.yml/runs?per_page=1&status=completed', {signal: AbortSignal.timeout(5000)});
    const [run] = (await res.json()).workflow_runs;
    backupIssue = run.conclusion !== 'success' ? 'The last backup failed.'
      : Date.now() - Date.parse(run.updated_at) > 180 * minute ? 'The scheduled backup is overdue.' : '';
  } catch {
    backupIssue = 'Could not check the backup.';
  }
  displayStatus();
}

function install(weeks: ReturnType<typeof mergeLive>) {
  const season = seasonStandings(weeks, verification.resolvedWeeks);
  const recent = recentStandings(weeks, verification.resolvedWeeks);
  const visible = scoringWeeks(weeks);
  const rows = [season.rows, ...visible.map(w => standings([w]))];

  const option = (id: string) => document.querySelector<HTMLButtonElement>('[data-period="'+id+'"]');
  const latest = visible.at(-1)!.period;
  if (!option(String(latest))) {
    const first = option(String(latest - 1))!;
    const next = first.cloneNode(true) as HTMLButtonElement;
    next.dataset.period = String(latest);
    next.dataset.label = 'Week ' + latest;
    next.firstChild!.textContent = next.dataset.label;
    first.before(next);
  }
  const current = weeks.at(-1)!.period;
  for (const {period} of visible.slice(-3)) {
    const item = option(String(period))!;
    const relative = period === current ? 'This Week' : period === current-1 ? 'Last Week' : '';
    const label = item.querySelector('small');
    if (relative) {
      item.dataset.relative = relative;
      const tag = label ?? document.createElement('small');
      tag.textContent = relative;
      if (!label) item.append(tag);
    } else {
      delete item.dataset.relative;
      label?.remove();
    }
  }
  option('season')!.dataset.note = season.note;

  if (recent && option('recent')) {
    rowsByPeriod.set('recent', recent.rows);
    option('recent')!.dataset.note = recent.range + '.' + (recent.rows.some(row => row.score === null)
      ? ' Some shooting totals are awaiting verification. Overall ranks need all eight categories.' : '');
  }
  periodNumbers.splice(0, periodNumbers.length, ...visible.map(w => w.period));
  weeklyRows.splice(0, weeklyRows.length, ...rows.slice(1));
  rowsByPeriod.set('season', season.rows);
  periodNumbers.forEach((week, i) => rowsByPeriod.set(String(week), weeklyRows[i]));
  refreshView();
}

async function checkScores(manual = false) {
  if (button.disabled) return;
  button.disabled = true;
  void monitor();
  try {
    const url = manual ? '/api/live?refresh=' + Date.now() : '/api/live';
    const response = await fetch(url, {signal: AbortSignal.timeout(12000)});
    if (!response.ok) throw Error('Fantrax HTTP ' + response.status);
    const result = await response.json();
    if (!Number.isFinite(result.checkedAt) || Date.now() - result.checkedAt > 10 * minute)
      throw Error('Outdated response');
    if (result.checkedAt >= asOf) {
      const next = mergeLive(weeks, result);
      if (JSON.stringify(weeks) !== JSON.stringify(next)) install(next);
      weeks = next;
      asOf = result.checkedAt;
    }
    liveIssue = '';
  } catch (error) {
    console.error('Keeping previous Fantrax scores', error);
    liveIssue = 'Live refresh failed. Showing the last available scores.';
  } finally {
    button.disabled = false;
    displayStatus();
  }
}

export function refresh() {
  displayStatus();
  button.addEventListener('click', () => checkScores(true));
  if (import.meta.env.DEV) return;
  void checkScores();
  const refreshIfVisible = () => {
    if (!document.hidden && Date.now() - asOf >= 15 * minute) void checkScores();
  };
  document.addEventListener('visibilitychange', refreshIfVisible);
  setInterval(() => { if (!document.hidden) void checkScores(); }, 15 * minute);
}
