export const leagueId = 'jdc94v3kmtvppxcs';

export async function request(endpoint, period) {
  const apiKey = process.env.FANTRAX_API_KEY?.trim();
  if (!apiKey) throw new Error('Missing FANTRAX_API_KEY');
  // Fantrax requires leagueId in the URL and reads historical periods from the POST body.
  const url = new URL(endpoint, 'https://www.fantrax.com/fxea/general/');
  url.searchParams.set('leagueId', leagueId);
  if (period !== undefined) url.searchParams.set('period', String(period));
  const response = await fetch(url, {
    method: 'POST',
    redirect: 'error',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'TransatlanticBallers/1.0' },
    body: JSON.stringify({apiKey, period}),
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error('Fantrax HTTP ' + response.status);
  const raw = await response.text();
  // Responses become public snapshots. Never persist or return an echoed key.
  if (raw.includes(apiKey)) throw new Error('Fantrax echoed the API key');
  let payload;
  try { payload = JSON.parse(raw); }
  catch { throw new Error('Invalid Fantrax JSON'); }
  if (payload?.error) {
    if (/api key/i.test(payload.error.message)) throw new Error('Fantrax rejected FANTRAX_API_KEY');
    throw new Error('Fantrax returned an API error');
  }
  return raw;
}
