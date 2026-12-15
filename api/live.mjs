import {request} from '../src/lib/request.mjs';

// Fixed league and periods only. The browser applies the same validation as CI.
export default async function live(_req, res) {
  try {
    const current = JSON.parse(await request('getMatchupScores'));
    const p = current.period;
    if (!Number.isSafeInteger(p) || p < 1) throw Error('Unexpected scoring period');
    const previous = p > 1 ? JSON.parse(await request('getMatchupScores', p - 1)) : null;
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=180');
    res.status(200).json({current, previous, checkedAt: Date.now()});
  } catch (error) {
    console.error('Fantrax live check failed', error);
    res.status(503).json({error:'Fantrax unavailable'});
  }
}
