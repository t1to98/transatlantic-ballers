export const leagueId = 'jdc94v3kmtvppxcs';
export async function request(endpoint, period) {
  const url = new URL(endpoint, 'https://www.fantrax.com/fxea/general/');
  url.searchParams.set('leagueId', leagueId);
  if (period !== undefined) url.searchParams.set('period', String(period));
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'TransatlanticBallers/1.0' },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error('Fantrax HTTP ' + response.status);
  return response.text();
}
