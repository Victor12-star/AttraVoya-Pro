import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  searchDestinations: vi.fn(),
  getNearbyAccommodation: vi.fn(),
  getPlannerAffordabilityEvidence: vi.fn(),
  getPlannerDestinationCandidates: vi.fn(),
  listBudgetPlanRequests: vi.fn(),
}));

vi.mock('../../src/lib/api-client.js', () => ({
  apiClient: {
    searchDestinations: mocks.searchDestinations,
    getNearbyAccommodation: mocks.getNearbyAccommodation,
    getPlannerAffordabilityEvidence: mocks.getPlannerAffordabilityEvidence,
    getPlannerDestinationCandidates: mocks.getPlannerDestinationCandidates,
    listBudgetPlanRequests: mocks.listBudgetPlanRequests,
  },
}));

const { CandidateEvidenceSection } =
  await import('../../src/features/planner/candidate-evidence-section.jsx');
const { CANDIDATE_EVIDENCE_LOCALES, getCandidateEvidenceCopy } =
  await import('../../src/features/planner/candidate-evidence-copy.js');
const { getBudgetPlannerCopy } = await import('../../src/features/planner/budget-planner-copy.js');

const copy = getCandidateEvidenceCopy('en');
const plannerCopy = getBudgetPlannerCopy('en');

function savedRequest() {
  return {
    id: 'request-1',
    origin: { label: 'Stockholm', cityId: 'city-stockholm', airportId: null },
    budget: { amount: '1000', currencyCode: 'EUR', safetyReservePercent: '10' },
    status: 'DRAFT',
  };
}

function candidateSet(overrides = {}) {
  return {
    requestId: 'request-1',
    mode: 'PUBLISHED_CATALOG',
    destinations: [
      {
        id: 'destination-lisbon',
        slug: 'lisbon-portugal',
        name: 'Lisbon',
        regionName: 'Lisbon District',
        country: { code: 'PT', name: 'Portugal' },
        summary: 'Published destination summary.',
      },
    ],
    evaluation: {
      budgetFit: 'NOT_EVALUATED',
      rankingApplied: false,
      priceDataAvailable: false,
      availabilityDataUsed: false,
    },
    provenance: {
      kind: 'PUBLISHED_CATALOG_CANDIDATE',
      source: 'ATTRAVOYA_PUBLISHED_DESTINATION_CATALOG',
      liveDataUsed: false,
      providerDataUsed: false,
      pricingDataUsed: false,
    },
    ...overrides,
  };
}

function evidence(overrides = {}) {
  return {
    requestId: 'request-1',
    destination: candidateSet().destinations[0],
    evidence: {
      policyKey: 'attravoya-affordability-evidence-v1',
      policyVersion: 1,
      status: 'INSUFFICIENT_EVIDENCE',
      required: [
        {
          category: 'FLIGHTS',
          targetAmount: '270.00',
          targetBasis: 'PLANNING_TARGET',
          status: 'NOT_CONFIGURED',
        },
        {
          category: 'ACCOMMODATION',
          targetAmount: '288.00',
          targetBasis: 'PLANNING_TARGET',
          status: 'COLLECTED',
        },
      ],
      collected: [
        {
          category: 'ACCOMMODATION',
          amountScope: 'PLANNER_CATEGORY_TOTAL',
          amountMin: '240.00',
          amountMax: '280.50',
          currencyCode: 'EUR',
          pricingBasis: 'VERIFIED_PRICE',
          confidence: 'HIGH',
          sourceProvider: 'verified-accommodation-test',
          sourceExternalId: 'property-123',
          sourceFetchedAt: '2026-09-06T07:30:00.000Z',
          verifiedMarketEvidence: true,
        },
      ],
      missingCategories: ['FLIGHTS'],
      collectionAttempts: [
        { category: 'FLIGHTS', status: 'NOT_CONFIGURED' },
        { category: 'ACCOMMODATION', status: 'COLLECTED' },
      ],
    },
    evaluation: {
      budgetFit: 'NOT_EVALUATED',
      rankingEligible: false,
      affordabilityConfirmed: false,
      evidenceReady: false,
    },
    provenance: {
      kind: 'AFFORDABILITY_EVIDENCE_GATE',
      liveDataUsed: false,
      providerDataUsed: true,
      pricingDataUsed: true,
    },
    ...overrides,
  };
}

function evaluatedEvidence() {
  const categories = [
    'FLIGHTS',
    'ACCOMMODATION',
    'FOOD',
    'LOCAL_TRANSPORT',
    'ACTIVITIES',
    'CHILDREN_ACTIVITIES',
    'AIRPORT_TRANSFER',
    'TRAVEL_INSURANCE',
  ];

  return {
    ...evidence(),
    evidence: {
      policyKey: 'attravoya-affordability-evidence-v1',
      policyVersion: 1,
      status: 'COMPLETE_EVIDENCE',
      required: categories.map((category) => ({
        category,
        targetAmount: '100.00',
        targetBasis: 'PLANNING_TARGET',
        status: 'COLLECTED',
      })),
      collected: categories.map((category, index) => ({
        category,
        amountScope: 'PLANNER_CATEGORY_TOTAL',
        amountMin: index === 0 ? '180.00' : '80.00',
        amountMax: index === 0 ? '220.00' : '90.00',
        currencyCode: 'EUR',
        pricingBasis: 'VERIFIED_PRICE',
        confidence: 'HIGH',
        sourceProvider: `verified-${category.toLowerCase()}-test`,
        sourceExternalId: `evidence-${index}`,
        sourceFetchedAt: '2026-09-06T16:00:00.000Z',
        verifiedMarketEvidence: true,
      })),
      missingCategories: [],
      collectionAttempts: categories.map((category) => ({ category, status: 'COLLECTED' })),
    },
    evaluation: {
      budgetFit: 'COMFORTABLE',
      rankingEligible: false,
      affordabilityConfirmed: true,
      evidenceReady: true,
      evaluationPolicy: {
        policyKey: 'attravoya-affordability-evaluation-v1',
        policyVersion: 1,
        status: 'EVALUATED',
        comparisonBasis: 'SPENDABLE_BUDGET',
        safetyReserveProtected: true,
        currencyCode: 'EUR',
        spendableBudget: '900.00',
        totalEvidenceRange: { amountMin: '740.00', amountMax: '850.00' },
      },
    },
    provenance: {
      kind: 'AFFORDABILITY_EVIDENCE_GATE',
      liveDataUsed: true,
      providerDataUsed: true,
      pricingDataUsed: true,
    },
  };
}

async function selectSavedBrief() {
  await screen.findByText(copy.notSelected);
  fireEvent.change(screen.getByLabelText(copy.selectLabel), {
    target: { value: 'request-1' },
  });
  await screen.findByText('Lisbon');
}

describe('CandidateEvidenceSection', () => {
  beforeEach(() => {
    mocks.getPlannerAffordabilityEvidence.mockReset();
    mocks.getPlannerDestinationCandidates.mockReset();
    mocks.listBudgetPlanRequests.mockReset();
    mocks.listBudgetPlanRequests.mockResolvedValue({ requests: [savedRequest()] });
    mocks.getPlannerDestinationCandidates.mockResolvedValue({
      destinationCandidates: candidateSet(),
    });
    mocks.getPlannerAffordabilityEvidence.mockResolvedValue({
      affordabilityEvidence: evidence(),
    });
  });

  it('provides candidate evidence copy for all 18 supported UI locales', () => {
    expect(CANDIDATE_EVIDENCE_LOCALES).toEqual([
      'en',
      'sv',
      'es',
      'de',
      'fr',
      'it',
      'pt',
      'nl',
      'no',
      'da',
      'fi',
      'pl',
      'tr',
      'ar',
      'zh',
      'ja',
      'ko',
      'hi',
    ]);

    for (const locale of CANDIDATE_EVIDENCE_LOCALES) {
      const localized = getCandidateEvidenceCopy(locale);
      expect(localized.title).toBeTruthy();
      expect(localized.notRanked).toBeTruthy();
      expect(localized.notAffordableYet).toBeTruthy();
      expect(localized.statuses.NOT_CONFIGURED).toBeTruthy();
      expect(Object.keys(localized.categories)).toHaveLength(8);
    }
  });

  it('shows unranked catalog candidates and waits for explicit evidence inspection', async () => {
    render(<CandidateEvidenceSection copy={copy} locale="en" plannerCopy={plannerCopy} />);

    await selectSavedBrief();

    expect(mocks.getPlannerDestinationCandidates).toHaveBeenCalledWith('request-1');
    expect(mocks.getPlannerAffordabilityEvidence).not.toHaveBeenCalled();
    expect(screen.getAllByText(copy.notRanked).length).toBeGreaterThan(0);
    expect(screen.queryByText(copy.notAffordableYet)).not.toBeInTheDocument();
    expect(screen.getByText('Published destination summary.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: copy.inspect }));

    expect(await screen.findByText('verified-accommodation-test')).toBeInTheDocument();
    expect(mocks.getPlannerAffordabilityEvidence).toHaveBeenCalledWith(
      'request-1',
      'destination-lisbon',
    );
    expect(screen.getByText('240.00–280.50 EUR')).toBeInTheDocument();
    expect(screen.getByText(copy.statuses.NOT_CONFIGURED)).toBeInTheDocument();
    expect(screen.getAllByText(copy.notAffordableYet).length).toBeGreaterThan(0);
    expect(
      screen.queryByText(/book now|best destination|recommended for you/i),
    ).not.toBeInTheDocument();
  });

  it('shows a verified comfortable budget-fit result without ranking or booking claims', async () => {
    mocks.getPlannerAffordabilityEvidence.mockResolvedValue({
      affordabilityEvidence: evaluatedEvidence(),
    });

    render(<CandidateEvidenceSection copy={copy} locale="en" plannerCopy={plannerCopy} />);

    await selectSavedBrief();
    fireEvent.click(screen.getByRole('button', { name: copy.inspect }));

    expect(await screen.findByText('Within spendable budget')).toBeInTheDocument();
    expect(screen.getByText('740.00–850.00 EUR')).toBeInTheDocument();
    expect(screen.getByText('900.00 EUR')).toBeInTheDocument();
    expect(screen.getByText('140.00 EUR')).toBeVisible();
    expect(screen.getByText('Find stays near Lisbon')).toBeVisible();
    expect(screen.getByText(/Destination accommodation range/)).toHaveTextContent(
      '80.00 EUR – 90.00 EUR',
    );
    expect(screen.getAllByText(copy.notRanked).length).toBeGreaterThan(0);
    expect(
      screen.queryByText(/book now|best destination|recommended for you/i),
    ).not.toBeInTheDocument();
  });

  it('rejects a candidate payload that claims ranking or pricing evaluation', async () => {
    mocks.getPlannerDestinationCandidates.mockResolvedValue({
      destinationCandidates: candidateSet({
        evaluation: {
          budgetFit: 'AFFORDABLE',
          rankingApplied: true,
          priceDataAvailable: true,
          availabilityDataUsed: false,
        },
      }),
    });

    render(<CandidateEvidenceSection copy={copy} locale="en" plannerCopy={plannerCopy} />);

    await screen.findByText(copy.notSelected);
    fireEvent.change(screen.getByLabelText(copy.selectLabel), {
      target: { value: 'request-1' },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(copy.candidatesUnavailable);
    expect(screen.queryByText('Lisbon')).not.toBeInTheDocument();
  });

  it('rejects evidence that tries to unlock affordability or ranking', async () => {
    mocks.getPlannerAffordabilityEvidence.mockResolvedValue({
      affordabilityEvidence: evidence({
        evaluation: {
          budgetFit: 'AFFORDABLE',
          rankingEligible: true,
          affordabilityConfirmed: true,
          evidenceReady: true,
        },
      }),
    });

    render(<CandidateEvidenceSection copy={copy} locale="en" plannerCopy={plannerCopy} />);

    await selectSavedBrief();
    fireEvent.click(screen.getByRole('button', { name: copy.inspect }));

    expect(await screen.findByRole('alert')).toHaveTextContent(copy.evidenceUnavailable);
    expect(screen.queryByText('verified-accommodation-test')).not.toBeInTheDocument();
  });

  it('keeps provider errors private and supports evidence retry', async () => {
    mocks.getPlannerAffordabilityEvidence
      .mockRejectedValueOnce(new Error('private provider response body'))
      .mockResolvedValueOnce({ affordabilityEvidence: evidence() });

    render(<CandidateEvidenceSection copy={copy} locale="en" plannerCopy={plannerCopy} />);

    await selectSavedBrief();
    fireEvent.click(screen.getByRole('button', { name: copy.inspect }));

    expect(await screen.findByRole('alert')).toHaveTextContent(copy.evidenceUnavailable);
    expect(screen.queryByText(/private provider response body/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: plannerCopy.retry }));
    await waitFor(() => expect(mocks.getPlannerAffordabilityEvidence).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('verified-accommodation-test')).toBeInTheDocument();
  });

  async function compare(second) {
    const lisbon = candidateSet().destinations[0];
    const porto = { ...lisbon, id: 'porto', name: 'Porto' };
    mocks.getPlannerDestinationCandidates.mockResolvedValue({
      destinationCandidates: candidateSet({ destinations: [lisbon, porto] }),
    });
    mocks.getPlannerAffordabilityEvidence
      .mockResolvedValueOnce({ affordabilityEvidence: evaluatedEvidence() })
      .mockResolvedValueOnce({ affordabilityEvidence: { ...second, destination: porto } });
    render(<CandidateEvidenceSection copy={copy} locale="en" plannerCopy={plannerCopy} />);
    await selectSavedBrief();
    const cards = screen.getAllByRole('article').map((el) => within(el));
    fireEvent.click(cards[0].getByRole('button'));
    await cards[0].findByText(/740.00–850.00 EUR/);
    fireEvent.click(cards[1].getByRole('button'));
    return cards;
  }
  it('replaces both group totals without mixing quotes between destinations', async () => {
    const cards = await compare(evaluatedEvidence());
    await cards[1].findByText(/Flights and stay/);
    expect(cards[0].getByText(/Aim for at most 360.00 EUR/)).toBeVisible();
    fireEvent.click(cards[0].getByText('Check your own quotes'));
    const fare = cards[0].getByLabelText('All flights (EUR)');
    const room = cards[0].getByLabelText('All rooms and nights (EUR)');
    fireEvent.change(fare, { target: { value: '260,00' } });
    expect(cards[0].queryByText(/Estimated whole trip/)).toBeNull();
    fireEvent.change(room, { target: { value: '100' } });
    expect(cards[0].getByText(/840.00 EUR – 900.00 EUR/)).toBeVisible();
    expect(cards[1].queryByText(/Estimated whole trip/)).toBeNull();
    fireEvent.change(room, { target: { value: '100.01' } });
    expect(cards[0].getByText(/up to 0.01 EUR/)).toBeVisible();
    fireEvent.change(room, { target: { value: '0' } });
    expect(cards[0].queryByText(/Estimated whole trip/)).toBeNull();
  });
  it('compares inspected destinations and clears results on refresh', async () => {
    const cards = await compare(evaluatedEvidence());
    await cards[1].findByText(/Oldest price collected/);
    expect(cards[1].getByText(/Accommodation · 80.00–90.00 EUR/)).toBeVisible();
    expect(cards[0].getByText('Availability not checked')).toBeVisible();
    expect(cards[0].getByText(/740.00–850.00 EUR/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: copy.refresh }));
    await screen.findByText('Porto');
    expect(screen.queryByText(/Oldest price collected/)).toBeNull();
  });
  it('keeps incomplete destinations unpriced and invalidates prior results on reinspection', async () => {
    const cards = await compare(evidence());
    await cards[1].findByText('Affordability not evaluated');
    expect(cards[1].queryByText(/EUR/)).toBeNull();
    fireEvent.click(cards[0].getByRole('button'));
    await cards[0].findByText('Affordability not evaluated');
    expect(cards[0].queryByText(/740.00/)).toBeNull();
  });
  it('does not compare different spendable budgets', async () => {
    const second = evaluatedEvidence();
    second.evaluation.evaluationPolicy.spendableBudget = '880.00';
    const cards = await compare(second);
    await cards[1].findByText(/880.00 EUR/);
    expect(cards[0].queryByText(/740.00/)).toBeNull();
  });
  it('rejects a complete range in another currency', async () => {
    const second = evaluatedEvidence();
    second.evaluation.evaluationPolicy.currencyCode = 'USD';
    second.evidence.collected.forEach((item) => {
      item.currencyCode = 'USD';
    });
    const cards = await compare(second);
    expect(await screen.findByRole('alert')).toHaveTextContent(copy.evidenceUnavailable);
    expect(cards[1].queryByText(/USD/)).toBeNull();
  });
  async function overBudget(spendable, flexible = false, locale = 'en') {
    const result = evaluatedEvidence();
    result.evidence.collected[1].amountMin = '280.00';
    result.evidence.collected[1].amountMax = '290.00';
    result.evaluation.evaluationPolicy.totalEvidenceRange = {
      amountMin: '940.00',
      amountMax: '1050.00',
    };
    result.evaluation.budgetFit = 'OVER_BUDGET';
    result.evaluation.affordabilityConfirmed = false;
    result.evaluation.evaluationPolicy.spendableBudget = spendable;
    mocks.listBudgetPlanRequests.mockResolvedValue({
      requests: [
        {
          ...savedRequest(),
          travellers: { adults: 2, childrenAges: [0, 8] },
          dates: { flexible, fixedDeparture: '2030-01-01', fixedReturn: '2030-01-04' },
        },
      ],
    });
    mocks.getPlannerAffordabilityEvidence.mockResolvedValue({ affordabilityEvidence: result });
    render(<CandidateEvidenceSection copy={copy} locale={locale} plannerCopy={plannerCopy} />);
    await selectSavedBrief();
    fireEvent.click(screen.getByRole('button', { name: copy.inspect }));
  }
  it('uses the saved dates and ages to explain group quote requirements', async () => {
    await overBudget('900.00');
    fireEvent.click(await screen.findByText('Check your own quotes'));
    expect(screen.getByText(/2030-01-01 – 2030-01-04 · 3 nights/)).toBeVisible();
    expect(screen.getByText(/Check infant fees and seating too/)).toHaveTextContent('0, 8');
  });
  it('avoids suggesting lodging alone when other costs already exceed the budget', async () => {
    await overBudget('700.00');
    expect(await screen.findByText(/Review flights/)).toBeVisible();
    expect(screen.queryByText('Explore stays')).toBeNull();
  });
  it('protects the reserve and rounds the nightly limit down for both lengths', async () => {
    await overBudget('900.00');
    expect(await screen.findByText('40.00 EUR – 150.00 EUR')).toBeVisible();
    expect(screen.getByText('140.00 EUR')).toBeVisible();
    expect(screen.getByText('3 nights · 46.66 EUR per night on average')).toBeVisible();
    expect(screen.getByText('2 nights · 70.00 EUR per night on average')).toBeVisible();
    expect(screen.getByText('Explore stays')).toHaveAttribute('href', '/stays');
  });
  it('avoids inferring a stay duration from a flexible window', async () => {
    await overBudget('900.00', true, 'sv');
    expect(await screen.findByText('Utforska boenden')).toBeVisible();
    expect(screen.queryByText(/per natt/)).toBeNull();
  });
  it('protects the reserve when the range straddles the spending limit', async () => {
    const snapshot = evaluatedEvidence();
    snapshot.evaluation.budgetFit = 'TIGHT';
    snapshot.evaluation.affordabilityConfirmed = false;
    snapshot.evaluation.evaluationPolicy.spendableBudget = '800.00';
    mocks.getPlannerAffordabilityEvidence.mockResolvedValue({ affordabilityEvidence: snapshot });
    render(<CandidateEvidenceSection copy={copy} locale="en" plannerCopy={plannerCopy} />);
    await selectSavedBrief();
    fireEvent.click(screen.getByRole('button', { name: copy.inspect }));
    expect(await screen.findByText('40.00 EUR')).toBeVisible();
    expect(screen.getByText('Room availability has not been checked.')).toBeVisible();
  });

  it('replaces both original lodging endpoints with one entered total', async () => {
    mocks.searchDestinations.mockResolvedValue({
      destinations: {
        results: [{ name: 'Lisbon', countryCode: 'PT', latitude: 38.7, longitude: -9.1 }],
      },
    });
    mocks.getNearbyAccommodation.mockResolvedValue({
      accommodation: { results: [{ name: 'Hotel' }] },
    });
    await overBudget('900.00');
    fireEvent.click(await screen.findByText('Find stays near Lisbon'));
    fireEvent.change(
      await screen.findByLabelText(/Your total for the whole stay/, {}, { timeout: 4000 }),
      {
        target: { value: '125' },
      },
    );
    expect(screen.getByText('Estimated whole trip · 785.00 EUR – 885.00 EUR')).toBeVisible();
    expect(screen.getByText('At least 15.00 EUR left after the reserve.')).toBeVisible();
    expect(screen.getByText('Average per traveller · 235.00 EUR – 262.50 EUR')).toBeVisible();
    expect(screen.getByText('Average per traveller · 196.25 EUR – 221.25 EUR')).toBeVisible();
    expect(screen.getByText('Budget per person after reserve · 225.00 EUR')).toBeVisible();
    fireEvent.click(screen.getByText('Compare group sizes'));
    expect(screen.getByText(/180.00 EUR per person/)).toBeVisible();
  });
});
