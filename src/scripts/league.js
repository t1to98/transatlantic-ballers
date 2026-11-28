import { periodNumbers, rowsByPeriod, rosterBase } from './league-data';
import { renderSpread } from './category-spread';
import { showChartPeriod } from './weekly-chart';

function rosterUrl(teamId){
  return rosterBase+';teamId='+encodeURIComponent(teamId);
}
const latestWeek = String(periodNumbers.at(-1));
let currentPeriod = latestWeek;
let lastViewedWeek = latestWeek;
let bestFirst=true;
let sort=-1, production=false;
function renderTable(){
  const rows=[...rowsByPeriod.get(currentPeriod)];
  const sortValue=t=>sort<0?t.rank:production?t.values[sort]:t.ranks[sort];
  const ascending=production && sort>=0 ? !bestFirst : bestFirst;
  rows.sort((a,b)=>{
    const left=sortValue(a), right=sortValue(b);
    if(left===null && right!==null)return 1;
    if(right===null && left!==null)return -1;
    return (ascending?1:-1)*(left-right)||a.name.localeCompare(b.name);
  });
  const body=document.querySelector('tbody');
  body.replaceChildren();
  for(const t of rows){
    const row=body.insertRow();
    row.insertCell().textContent=t.rank??'—';
    const roster=document.createElement('a');
    roster.href=rosterUrl(t.id);
    roster.target='_blank';
    roster.rel='noopener';
    roster.textContent=t.name;
    roster.title='Open '+t.name+' on Fantrax (new tab)';
    row.insertCell().append(roster);
    row.insertCell().textContent=t.score??'—';
    row.insertCell().textContent=t.gp;
    t.ranks.forEach((r,i)=>{
      const cell=row.insertCell();
      if(r===null && (!production || t.values[i]===null)){cell.textContent='—';return;}
      if(r!==null)cell.className='tier'+Math.min(3,Math.floor((Math.ceil(r)-1)/3));
      const percent=i===0||i===2;
      cell.textContent=production?(percent?(100*t.values[i]).toFixed(2)+'%':t.values[i].toFixed(2)):r;
    });
  }
  for(const button of document.querySelectorAll('[data-sort]')){
    if(Number(button.dataset.sort)===sort)button.parentNode.setAttribute('aria-sort',ascending?'ascending':'descending');
    else button.parentNode.removeAttribute('aria-sort');
  }
  for(const id of ['rank','production'])document.getElementById(id).setAttribute('aria-pressed',String((id==='production')===production));
}
const picker = document.querySelector('.period-picker');
const trigger = picker.querySelector('.period-field');
const returnButton = picker.querySelector('[data-return-week]');
const stepButtons = picker.querySelectorAll('[data-step]');
const dialog = document.getElementById('period-dialog');
const options = [...dialog.querySelectorAll('[data-period]')];
const byPeriod = new Map(options.map(option => [option.dataset.period, option]));
const periodOrder = [...byPeriod.keys()].reverse();
function stepTo(direction) {
  return periodOrder[periodOrder.indexOf(currentPeriod) + direction];
}
function returnWeek() {
  return currentPeriod === 'recent' || currentPeriod === 'season' ? lastViewedWeek : latestWeek;
}
function showPeriod(period) {
  const rows = rowsByPeriod.get(period);
  const option = byPeriod.get(period);
  if (!rows || !option) return;
  currentPeriod = period;
  const weekly = period !== 'recent' && period !== 'season';
  if (weekly) lastViewedWeek = period;
  const { label, relative, note } = option.dataset;
  for (const item of options) item.setAttribute('aria-pressed', String(item === option));
  picker.querySelector('.week-prefix').textContent = relative ? label + ' • ' : '';
  picker.querySelector('.period-name').textContent = relative || label;
  const target = byPeriod.get(returnWeek());
  returnButton.hidden = !target || returnWeek() === period;
  if (target) returnButton.querySelector('span').textContent = 'Back to ' + (target.dataset.relative || target.dataset.label);
  for (const button of stepButtons) {
    const next = byPeriod.get(stepTo(Number(button.dataset.step)));
    button.disabled = !next;
    const name = next ? 'Go to ' + (next.dataset.relative || next.dataset.label) : 'No further periods';
    button.setAttribute('aria-label', name);
    button.title = next ? name : '';
  }
  for (const element of document.querySelectorAll('#note, #spread-note')) {
    element.textContent = note || '';
    element.hidden = !note;
  }
  renderTable();
  renderSpread(rows);
  showChartPeriod(weekly ? Number(period) : 0);
}
trigger.addEventListener('click', () => {
  trigger.focus({ preventScroll: true });
  trigger.setAttribute('aria-expanded', 'true');
  dialog.showModal();
  dialog.querySelector('[aria-pressed="true"]').focus();
});
returnButton.addEventListener('click', () => {
  showPeriod(returnWeek());
  trigger.focus({ preventScroll: true });
});
for (const button of stepButtons)
  button.addEventListener('click', () => showPeriod(stepTo(Number(button.dataset.step))));
for (const option of options) {
  option.addEventListener('click', () => {
    showPeriod(option.dataset.period);
    dialog.close();
  });
}
dialog.querySelector('.close-period').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => {
  trigger.setAttribute('aria-expanded', 'false');
});
document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{const next=Number(b.dataset.sort);bestFirst=next===sort?!bestFirst:true;sort=next;renderTable()});
for(const id of ['rank','production'])document.getElementById(id).onclick=()=>{production=id==='production';renderTable()};
showPeriod(currentPeriod);

const links = [...document.querySelectorAll('nav a[href]')].filter(link => link.hash !== '#top');
const sections = links.map(link => document.querySelector(link.hash));
function updateNavigation() {
  const atBottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const active = atBottom ? sections.at(-1) : sections.filter(section => section.getBoundingClientRect().top <= window.innerHeight * .4).at(-1) ?? sections[0];
  for (const link of links) {
    if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll',updateNavigation,{passive:true});
window.addEventListener('resize',updateNavigation);
updateNavigation();
