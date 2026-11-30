import { categories } from '../lib/fantrax';
import { rankTierClass, type TeamRow } from './league-data';

const tip = document.querySelector<HTMLElement>('#table-tip')!;
const table = tip.querySelector('table')!;
const [totalRow, rateRow] = table.tBodies[0].rows;
const [totalRankLabel, rateRankLabel] = table.querySelectorAll<HTMLElement>('[data-tip-rank]');
const categoryHeader = table.querySelector<HTMLElement>('[data-category]')!;
const teamName = table.querySelector<HTMLElement>('[data-team-name]')!;
const rankGap = table.querySelector<HTMLElement>('[data-rank-gap]')!;
const tooltipNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const tooltipPercent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 });
let anchor: HTMLButtonElement | null = null;
let pinned = false;

export function closeTableDetail() {
  anchor?.removeAttribute('aria-describedby');
  anchor?.classList.remove('inspected');
  anchor = null;
  pinned = false;
  tip.hidden = true;
}

export function detailButton(row: TeamRow, i: number, perGame: boolean) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'stat-detail';
  const category = categories[i], percent = category.endsWith('%');
  const total = row.totals[i], average = row.values[i], rank = row.byTotal.ranks[i];
  const rate = average === null ? '—' : percent ? (100 * average).toFixed(2) + '%' : average.toFixed(2);
  button.textContent = perGame ? rate : String(rank ?? '—');
  const unit = perGame ? (percent ? category : category + ' per game') : category + ' total rank';
  button.setAttribute('aria-label', [row.name, unit, button.textContent].join(', '));

  function open() {
    if (anchor === button) return;
    closeTableDetail();
    anchor = button;
    teamName.textContent = row.name;
    categoryHeader.textContent = category;
    const rateRank = row.ranks[i];
    const gap = rank === null || rateRank === null ? 0
      : Math.trunc(perGame ? rank - rateRank : rateRank - rank);
    rankGap.hidden = gap === 0;
    if (gap !== 0) {
      const places = Math.abs(gap);
      rankGap.textContent = String(places);
      rankGap.dataset.direction = gap > 0 ? 'up' : 'down';
      rankGap.setAttribute('aria-label', `${places} ${places === 1 ? 'place' : 'places'} ${gap > 0 ? 'higher' : 'lower'} than ${perGame ? 'total' : 'per-game'} rank`);
    }
    const formatter = percent ? tooltipPercent : tooltipNumber;
    totalRankLabel.textContent = String(rank ?? '—');
    totalRankLabel.className = rankTierClass(rank);
    totalRow.cells[1].textContent = total === null ? '—' : formatter.format(total);
    rateRankLabel.textContent = String(rateRank ?? '—');
    rateRankLabel.className = rankTierClass(rateRank);
    rateRow.cells[1].textContent = average === null ? '—' : formatter.format(average);
    tip.hidden = false;
    const box = button.getBoundingClientRect(), bounds = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(innerWidth - bounds.width - 8, box.left + (box.width - bounds.width) / 2)) + 'px';
    tip.style.top = (box.top >= bounds.height + 8 ? box.top - bounds.height - 6 : box.bottom + 6) + 'px';
    button.setAttribute('aria-describedby', tip.id);
    button.classList.add('inspected');
  }

  button.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch' && !pinned) open(); });
  button.addEventListener('pointerleave', () => { if (anchor === button && !pinned) closeTableDetail(); });
  button.addEventListener('focus', () => { if (button.matches(':focus-visible')) open(); });
  button.addEventListener('blur', () => { if (anchor === button) closeTableDetail(); });
  button.addEventListener('click', () => {
    if (anchor === button && pinned) return closeTableDetail();
    open();
    pinned = true;
  });
  return button;
}

document.addEventListener('pointerdown', event => {
  if (anchor && !anchor.contains(event.target as Node)) closeTableDetail();
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeTableDetail(); });
document.addEventListener('scroll', closeTableDetail, {capture: true, passive: true});
window.addEventListener('resize', closeTableDetail);
