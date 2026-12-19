import test from 'node:test';
import assert from 'node:assert/strict';
import {request, leagueId} from '../src/lib/request.mjs';

test('authenticate current and historical scores without exposing the key', async t => {
  const original = process.env.FANTRAX_API_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.FANTRAX_API_KEY;
    else process.env.FANTRAX_API_KEY = original;
  });
  delete process.env.FANTRAX_API_KEY;
  await assert.rejects(request('getMatchupScores'), /Missing FANTRAX_API_KEY/);
  const apiKey = process.env.FANTRAX_API_KEY = 'test-only-secret';
  let reply = '{"period":8}';
  let period: number | undefined;
  t.mock.method(globalThis, 'fetch', async (url: URL, options: RequestInit) => {
    assert.equal(url.searchParams.get('leagueId'), leagueId);
    assert.ok(!url.href.includes(apiKey));
    assert.equal(options.method, 'POST');
    assert.equal(options.body, JSON.stringify({apiKey, period}));
    return new Response(reply);
  });
  assert.equal(await request('getMatchupScores'), reply);
  period = 7;
  reply = '{"period":7}';
  assert.equal(await request('getMatchupScores', period), reply);
  reply = '{"error":{"message":"This API requires an API key."}}';
  await assert.rejects(request('getMatchupScores', period), /rejected FANTRAX_API_KEY/);
  reply = JSON.stringify({apiKey});
  await assert.rejects(request('getMatchupScores', period), /echoed/);
});
