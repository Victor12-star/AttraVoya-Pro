import { afterEach, expect, it, vi } from 'vitest';
import { supplierPricing } from './supplier-pricing.js';

const config = {
  PLANNER_QUOTE_URL: 'https://quotes.example.test/prices',
  PLANNER_QUOTE_TOKEN: 'x'.repeat(40),
};
const input = {
  destination: { cityId: 'lisbon' },
  searchContext: {
    origin: { airportId: 'arn', label: 'private' },
    dates: { flexible: false, fixedDeparture: '2099-01-02', fixedReturn: '2099-01-06' },
    travellers: { adults: 2, childrenAges: [3, 8] },
    budget: { currencyCode: 'EUR', totalBudget: '5000' },
  },
};
afterEach(() => vi.unstubAllGlobals());
function setup(changes = {}) {
  const post = vi.fn(async (_url, options) => {
    const query = JSON.parse(options.body);
    return Response.json({
      query,
      environment: 'LIVE',
      scope: query.category === 'FLIGHTS' ? 'ROUND_TRIP_ALL_TRAVELLERS' : 'ENTIRE_STAY_ALL_ROOMS',
      includesTaxesAndFees: true,
      currencyCode: 'EUR',
      amountMin: '123.00',
      amountMax: '150.00',
      confidence: 'HIGH',
      sourceProvider: 'fixture',
      sourceFetchedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 60000).toISOString(),
      ...changes,
    });
  });
  vi.stubGlobal('fetch', post);
  return post;
}
it('defaults to no provider and rejects incomplete or insecure configuration', () => {
  expect(supplierPricing({})).toEqual({});
  expect(() => supplierPricing({ ...config, PLANNER_QUOTE_TOKEN: '' })).toThrow();
  expect(() =>
    supplierPricing({ ...config, PLANNER_QUOTE_URL: 'http://quotes.example.test' }),
  ).toThrow();
});
it('binds quotes to dates and party without forwarding the budget or labels', async () => {
  const post = setup();
  const adapter = configured();
  const flight = await adapter.plannerFlightPricingCollector.collect(input);
  const stay = await adapter.plannerAccommodationPricingCollector.collect(input);
  if (!flight || !stay) throw new Error('Missing test quotes');
  expect(flight.category).toBe('FLIGHTS');
  expect(stay.category).toBe('ACCOMMODATION');
  expect(flight.sourceExternalId).not.toBe(stay.sourceExternalId);
  const queries = post.mock.calls.map(([, options]) => JSON.parse(options.body));
  expect(queries[0]).toMatchObject({
    originAirportId: 'arn',
    childrenAges: [3, 8],
    start: '2099-01-02',
  });
  expect(queries[1]).not.toHaveProperty('originAirportId');
  expect(JSON.stringify(queries)).not.toMatch(/private|5000/);
});
it.each([
  { query: {} },
  { environment: 'TEST' },
  { scope: 'PER_PERSON' },
  { includesTaxesAndFees: false },
  { currencyCode: 'USD' },
  { amountMax: '100' },
])('rejects invalid quote %j', async (changes) => {
  setup(changes);
  await expect(configured().plannerFlightPricingCollector.collect(input)).rejects.toThrow();
});
it.each([
  { amountMin: '0' },
  { expiresAt: '2020-01-01T00:00:00Z' },
  { sourceFetchedAt: '2020-01-01T00:00:00Z' },
])('discards unusable prices %j', async (changes) => {
  setup(changes);
  expect(await configured().plannerAccommodationPricingCollector.collect(input)).toBeNull();
});
it('does not request flexible dates or unresolved flight origins', async () => {
  const post = setup();
  const collector = configured().plannerFlightPricingCollector;
  for (const changes of [
    { dates: { ...input.searchContext.dates, flexible: true } },
    { origin: { label: 'Stockholm' } },
  ]) {
    expect(
      await collector.collect({ ...input, searchContext: { ...input.searchContext, ...changes } }),
    ).toBeNull();
  }
  expect(post).not.toHaveBeenCalled();
});
function configured() {
  const adapter = supplierPricing(config);
  const { plannerFlightPricingCollector, plannerAccommodationPricingCollector } = adapter;
  if (!plannerFlightPricingCollector || !plannerAccommodationPricingCollector) {
    throw new Error('Collectors missing');
  }
  return { plannerFlightPricingCollector, plannerAccommodationPricingCollector };
}
