import test from 'node:test';
import assert from 'node:assert/strict';
import { discover } from './discover-place-photos.mjs';

test('only returns matching nearby JPEG candidates for review', async () => {
  const rows = await discover('sv', 'Postmuseum', 59.323, 18.069, async (url) => {
    assert.equal(url.hostname, 'sv.wikipedia.org');
    assert.equal(url.searchParams.get('ggscoord'), '59.323|18.069');
    return {
      ok: true,
      json: async () => ({
        query: {
          pages: [
            { title: 'Postmuseum café', pageimage: 'Other.jpg' },
            { title: 'Postmuseum', pageimage: 'Logo.svg' },
            { title: 'POSTMUSEUM', pageimage: 'Post & mail.JPG' },
          ],
        },
      }),
    };
  });
  assert.deepEqual(
    rows.map((row) => row.review),
    ['https://commons.wikimedia.org/wiki/File:Post%20%26%20mail.JPG'],
  );
});
test('rejects invalid language and coordinates before making a request', async () => {
  await assert.rejects(discover('en.example', 'Test', 0, 0), /Invalid/);
  await assert.rejects(discover('en', 'Test', 91, 0), /Invalid/);
});
