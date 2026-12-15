import {readFile, writeFile} from 'node:fs/promises';
import {request,normalize,validateReplacement} from '../src/lib/fantrax.ts';
import {weeklyShooting, type VerifiedWeek} from '../src/lib/shooting.ts';
const dir='data/2026-27/raw';
const freshnessPath = 'data/2026-27/last-update.json';
const lastUpdate = await readFile(freshnessPath, 'utf8').catch(error => {
  if (error.code === 'ENOENT') return null;
  throw error;
});
const {resolvedWeeks}: {resolvedWeeks: VerifiedWeek[]} = JSON.parse(
  await readFile('data/2026-27/shooting-verification.json','utf8')
);
const current=await request('getMatchupScores');
const latest=normalize(current);
if (await readFile(dir+'/week-'+(latest.period+1)+'.json','utf8').catch(e=>{
  if(e.code==='ENOENT') return null;
  throw e;
})) throw Error('Fantrax returned an older scoring period');
const baseline=normalize(await readFile(dir+'/week-1.json','utf8'),1);
const pending=new Map();
for(let p=1;p<=latest.period;p++){
  const path=dir+'/week-'+p+'.json';
  const old=await readFile(path,'utf8').catch(e=>{if(e.code==='ENOENT')return null;throw e});
  if(old && p<latest.period-1 && !process.env.FULL_BACKFILL)continue;
  const raw=p===latest.period?current:await request('getMatchupScores',p);
  const week=normalize(raw,p);
  validateReplacement(week,baseline,old ? normalize(old,p) : undefined);
  for (const team of week.teams) {
    const evidence = resolvedWeeks.find(v=>v.period===p && v.teamId===team.teamId);
    const shots = weeklyShooting(team, evidence);
    if (!shots.fg || !shots.ft) {
      console.warn(`::warning file=${path}::Week ${p}, team ${team.teamId}: check the shooting totals against Fantrax Season Stats.`);
    }
  }
  if (raw !== old) pending.set(path,raw);
}
for(const [path,raw] of pending)await writeFile(path,raw);
if (pending.size || lastUpdate === null) {
  const updatedAt = new Date().toISOString();
  await writeFile(freshnessPath, JSON.stringify({ updatedAt }, null, 2) + '\n');
}
