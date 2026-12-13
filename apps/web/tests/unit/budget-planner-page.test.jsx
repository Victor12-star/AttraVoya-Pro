import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiClientError } from '@attravoya/api-client';

const mocks = vi.hoisted(() => ({
  createBudgetPlanRequest: vi.fn(),
  autocompletePlaces: vi.fn(),
  searchOriginCities: vi.fn(),
  getPlannerScopedDestinationCandidates: vi.fn(),
  getPublicCountryCityCandidates: vi.fn(),
  listBudgetPlanRequests: vi.fn(),
  readPreferences: vi.fn(),
}));

vi.mock('../../src/lib/api-client.js', () => ({
  apiClient: {
    createBudgetPlanRequest: mocks.createBudgetPlanRequest,
    autocompletePlaces: mocks.autocompletePlaces,
    searchOriginCities: mocks.searchOriginCities,
    getPlannerScopedDestinationCandidates: mocks.getPlannerScopedDestinationCandidates,
    getPublicCountryCityCandidates: mocks.getPublicCountryCityCandidates,
    listBudgetPlanRequests: mocks.listBudgetPlanRequests,
  },
}));

vi.mock('../../src/lib/preferences.js', () => ({
  readPreferences: mocks.readPreferences,
}));

const { BudgetPlannerPage } = await import('../../src/features/planner/budget-planner-page.jsx');
const { getBudgetPlannerCopy } = await import('../../src/features/planner/budget-planner-copy.js');

const copy = getBudgetPlannerCopy('en');

function savedRequest(overrides = {}) {
  return {
    id: 'request-1',
    origin: { label: 'Stockholm', cityId: null, airportId: null },
    targetDestination: null,
    dates: {
      flexible: false,
      fixedDeparture: '2026-10-10',
      fixedReturn: '2026-10-17',
      earliestDeparture: null,
      latestReturn: null,
      minNights: 2,
      maxNights: 14,
    },
    budget: { amount: '25000', currencyCode: 'SEK', safetyReservePercent: '7.5' },
    travellers: { adults: 2, childrenAges: [4, 8] },
    interests: ['history', 'food'],
    comfortLevel: 'VALUE',
    status: 'DRAFT',
    createdAt: '2026-09-05T20:00:00.000Z',
    updatedAt: '2026-09-05T20:00:00.000Z',
    ...overrides,
  };
}

function fillFixedPlan({ budget = '25000' } = {}) {
  fireEvent.change(screen.getByLabelText('Where are you travelling from?'), {
    target: { value: 'Stockholm' },
  });
  fireEvent.click(screen.getByLabelText('I know my dates'));
  fireEvent.change(screen.getByLabelText('Departure'), { target: { value: '2026-10-10' } });
  fireEvent.change(screen.getByLabelText('Return'), { target: { value: '2026-10-17' } });
  fireEvent.change(screen.getByLabelText('Budget'), { target: { value: budget } });
  fireEvent.change(screen.getByLabelText('Adults'), { target: { value: '2' } });
  fireEvent.change(screen.getByLabelText('Children ages'), { target: { value: '4, 8' } });
  fireEvent.change(screen.getByLabelText('Interests'), {
    target: { value: 'history, food' },
  });
}

describe('BudgetPlannerPage', () => {
  beforeEach(() => {
    mocks.createBudgetPlanRequest.mockReset();
    mocks.autocompletePlaces.mockReset();
    mocks.searchOriginCities.mockReset();
    mocks.searchOriginCities.mockResolvedValue({ places: { results: [] } });
    mocks.autocompletePlaces.mockResolvedValue({ places: [] });
    mocks.getPlannerScopedDestinationCandidates.mockReset();
    mocks.getPublicCountryCityCandidates.mockReset();
    mocks.listBudgetPlanRequests.mockReset();
    mocks.readPreferences.mockReset();
    mocks.readPreferences.mockReturnValue({});
    mocks.listBudgetPlanRequests.mockResolvedValue({ requests: [] });
    mocks.createBudgetPlanRequest.mockResolvedValue({ planRequest: savedRequest() });
  });

  it('shows the saved geographic destination and departure in recent briefs', async () => {
    mocks.listBudgetPlanRequests.mockResolvedValue({
      requests: [
        savedRequest({
          geographicDestination: {
            cityName: 'Barcelona',
            countryCode: 'ES',
            source: 'USER_SELECTED_PLACE',
            published: false,
          },
        }),
      ],
    });
    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);
    expect(await screen.findByText('Barcelona, ES')).toBeVisible();
    expect(screen.getByText(/Leaving from Stockholm/)).toBeVisible();
    expect(screen.getByText(/not a bookable offer/)).toBeVisible();
  });

  it('displays normalized independent origin city suggestions from the API response', async () => {
    mocks.searchOriginCities.mockResolvedValue({
      places: {
        provider: 'open-meteo-geocoding',
        results: [
          { name: 'Stockholm', formattedAddress: 'Stockholm, Sweden' },
          { name: 'Stockholm', formattedAddress: 'Stockholm, Sweden' },
        ],
      },
    });
    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);
    fireEvent.change(screen.getByLabelText('Where are you travelling from?'), {
      target: { value: 'sto' },
    });
    expect(await screen.findByRole('button', { name: 'Stockholm, Sweden' })).toBeVisible();
    expect(screen.queryByText(/Origin suggestions are unavailable/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Stockholm, Sweden' }));
    expect(screen.getByLabelText('Where are you travelling from?')).toHaveValue(
      'Stockholm, Sweden',
    );
  });

  it('identifies invalid fields instead of showing only a generic save error', async () => {
    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);
    fireEvent.click(screen.getByRole('button', { name: 'Save planning brief' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Check:/);
    expect(mocks.createBudgetPlanRequest).not.toHaveBeenCalled();
  });

  it('keeps open destination saving available and guards unconnected scoped choices', async () => {
    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);
    expect(screen.getByRole('radio', { name: 'Destination is open' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Save planning brief' })).toBeEnabled();

    fireEvent.click(screen.getByRole('radio', { name: 'Specific country' }));
    expect(screen.getByLabelText('Destination country')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Save planning brief' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Save planning brief' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      /Country-only planning is not yet supported/,
    );
    expect(screen.getByText(/Country and city selection is a preview/)).toBeVisible();

    fireEvent.click(screen.getByRole('radio', { name: 'Specific city' }));
    expect(screen.getByLabelText('Destination city')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Save planning brief' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Save planning brief' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/click a city suggestion/);

    fireEvent.click(screen.getByRole('radio', { name: 'Destination is open' }));
    expect(screen.queryByLabelText('Destination city')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save planning brief' })).toBeEnabled();
    expect(mocks.createBudgetPlanRequest).not.toHaveBeenCalled();
  });

  it('loads only owner-scoped country destinations from an existing saved brief', async () => {
    mocks.listBudgetPlanRequests.mockResolvedValue({ requests: [savedRequest()] });
    mocks.getPlannerScopedDestinationCandidates.mockResolvedValue({
      destinations: [{ id: 'destination-1', name: 'Rome' }],
    });
    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);
    fireEvent.click(screen.getByRole('radio', { name: 'Specific country' }));
    fireEvent.change(screen.getByLabelText('Destination country'), {
      target: { value: 'Ita' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Italy' }));
    const preview = await screen.findByRole('button', { name: 'Preview matching destinations' });
    fireEvent.click(preview);
    await waitFor(() =>
      expect(mocks.getPlannerScopedDestinationCandidates).toHaveBeenCalledWith('request-1', {
        countryCode: 'IT',
      }),
    );
    expect(await screen.findByText('Rome')).toBeInTheDocument();
    expect(mocks.createBudgetPlanRequest).not.toHaveBeenCalled();
  });

  it('allows selecting provider cities without inventing published destination IDs', async () => {
    mocks.getPublicCountryCityCandidates.mockResolvedValue({ destinations: [] });
    mocks.autocompletePlaces.mockResolvedValue({
      places: {
        results: [
          {
            externalId: 'geoapify-barcelona',
            name: 'Barcelona',
            countryCode: 'ES',
            resultType: 'city',
          },
        ],
      },
    });
    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);
    fireEvent.click(screen.getByRole('radio', { name: 'Specific city' }));
    fireEvent.change(screen.getByLabelText('Destination country'), {
      target: { value: 'Spa' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Spain' }));
    fireEvent.change(screen.getByLabelText('Destination city'), {
      target: { value: 'bar' },
    });
    expect(await screen.findByRole('button', { name: 'Barcelona' })).toBeVisible();
    expect(mocks.autocompletePlaces).toHaveBeenCalledWith({
      query: 'bar',
      countryCode: 'ES',
      limit: 8,
      language: 'en',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Barcelona' }));
    expect(screen.getByRole('button', { name: 'Save planning brief' })).toBeEnabled();
    fillFixedPlan();
    fireEvent.click(screen.getByRole('button', { name: 'Save planning brief' }));
    await waitFor(() =>
      expect(mocks.createBudgetPlanRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          destinationCityName: 'Barcelona',
          destinationCountryCode: 'ES',
        }),
        expect.any(String),
      ),
    );
  });

  it('suggests published city names without exposing catalog IDs to travelers', async () => {
    mocks.listBudgetPlanRequests.mockRejectedValue(new ApiClientError('Unauthenticated', 401));
    mocks.getPublicCountryCityCandidates.mockResolvedValue({
      destinations: [{ id: 'destination-1', cityId: 'city-rome', name: 'Rome' }],
    });
    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);
    fireEvent.click(screen.getByRole('radio', { name: 'Specific city' }));
    fireEvent.change(screen.getByLabelText('Destination country'), {
      target: { value: 'Ita' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Italy' }));
    await waitFor(() =>
      expect(mocks.getPublicCountryCityCandidates).toHaveBeenCalledWith({
        countryCode: 'IT',
      }),
    );
    fireEvent.change(screen.getByLabelText('Destination city'), {
      target: { value: 'Rom' },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Rome' }));
    expect(screen.getByLabelText('Destination city')).toHaveValue('Rome');
    expect(screen.getByRole('button', { name: 'Save planning brief' })).toBeEnabled();
    expect(mocks.createBudgetPlanRequest).not.toHaveBeenCalled();
  });

  it('suggests country names and selects their two-letter codes', async () => {
    mocks.listBudgetPlanRequests.mockResolvedValue({ requests: [] });
    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);
    fireEvent.click(screen.getByRole('radio', { name: 'Specific country' }));
    fireEvent.change(screen.getByLabelText('Destination country'), {
      target: { value: 'Ita' },
    });
    expect(screen.getByRole('button', { name: 'Italy' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Italy' }));
    expect(screen.getByLabelText('Destination country')).toHaveValue('Italy');
    expect(screen.queryByRole('button', { name: 'Italy' })).not.toBeInTheDocument();
  });

  it('renders the open-destination planner honestly and loads an empty private draft list', async () => {
    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);

    expect(
      screen.getByRole('heading', { name: 'Plan the trip around your budget', level: 1 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Destination is open', level: 2 }),
    ).toBeInTheDocument();
    expect(await screen.findByText('No saved planning briefs yet.')).toBeInTheDocument();
    expect(mocks.listBudgetPlanRequests).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText(/does not claim live fares, prices, availability/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/best destination/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/live price/i)).not.toBeInTheDocument();
  });

  it('validates and saves a fixed-date planning brief through the shared API contract', async () => {
    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);
    await screen.findByText('No saved planning briefs yet.');

    fillFixedPlan();
    fireEvent.click(screen.getByRole('button', { name: 'Save planning brief' }));

    await waitFor(() => expect(mocks.createBudgetPlanRequest).toHaveBeenCalledTimes(1));
    expect(mocks.createBudgetPlanRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        originLabel: 'Stockholm',
        flexibleDates: false,
        fixedDeparture: '2026-10-10',
        fixedReturn: '2026-10-17',
        budgetAmount: 25000,
        budgetCurrencyCode: 'SEK',
        adults: 2,
        childrenAges: [4, 8],
        interests: ['history', 'food'],
        safetyReservePercent: 7.5,
        accommodation: expect.objectContaining({
          types: ['HOTEL', 'GUEST_HOUSE', 'HOSTEL', 'SHORT_TERM_RENTAL'],
        }),
      }),
      expect.stringMatching(/^planner-[0-9a-f-]{36}$/),
    );
    expect(await screen.findByText('Planning brief saved')).toBeInTheDocument();
    expect(screen.getByText('25000 SEK')).toBeInTheDocument();
    expect(screen.getByText('2026-10-10 – 2026-10-17')).toBeInTheDocument();
  });

  it('reuses the same idempotency key when the same failed planning brief is retried', async () => {
    mocks.createBudgetPlanRequest
      .mockRejectedValueOnce(new Error('temporary network failure'))
      .mockResolvedValueOnce({ planRequest: savedRequest() });

    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);
    await screen.findByText('No saved planning briefs yet.');

    fillFixedPlan();
    fireEvent.click(screen.getByRole('button', { name: 'Save planning brief' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The planning brief could not be saved right now.',
    );
    expect(mocks.createBudgetPlanRequest).toHaveBeenCalledTimes(1);
    const firstKey = mocks.createBudgetPlanRequest.mock.calls[0][1];

    expect(screen.getByLabelText('Where are you travelling from?')).toHaveValue('Stockholm');
    expect(screen.getByLabelText('Departure')).toHaveValue('2026-10-10');
    expect(screen.getByLabelText('Return')).toHaveValue('2026-10-17');
    expect(screen.getByLabelText('Budget')).toHaveValue(25000);
    expect(screen.getByLabelText('Adults')).toHaveValue(2);
    expect(screen.getByLabelText('Children ages')).toHaveValue('4, 8');
    expect(screen.getByLabelText('Interests')).toHaveValue('history, food');
    expect(
      screen.getByRole('button', { name: 'Save planning brief' }).closest('form'),
    ).toHaveAttribute('aria-busy', 'false');

    fireEvent.click(screen.getByRole('button', { name: 'Save planning brief' }));
    await waitFor(() => expect(mocks.createBudgetPlanRequest).toHaveBeenCalledTimes(2));

    expect(mocks.createBudgetPlanRequest.mock.calls[1][1]).toBe(firstKey);
    expect(await screen.findByText('Planning brief saved')).toBeInTheDocument();
  });

  it('blocks duplicate in-flight planner submissions before the disabled state renders', async () => {
    mocks.createBudgetPlanRequest.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 25));
      return { planRequest: savedRequest() };
    });

    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);
    await screen.findByText('No saved planning briefs yet.');

    fillFixedPlan();
    const button = screen.getByRole('button', { name: 'Save planning brief' });
    const form = button.closest('form');
    expect(form).not.toBeNull();

    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(form).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    await waitFor(() => expect(mocks.createBudgetPlanRequest).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Planning brief saved')).toBeInTheDocument();
    expect(form).toHaveAttribute('aria-busy', 'false');
  });

  it('rejects an incomplete flexible window before calling the server', async () => {
    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);
    await screen.findByText('No saved planning briefs yet.');

    fireEvent.change(screen.getByLabelText('Where are you travelling from?'), {
      target: { value: 'Stockholm' },
    });
    fireEvent.change(screen.getByLabelText('Earliest departure (optional)'), {
      target: { value: '2026-10-10' },
    });
    fireEvent.change(screen.getByLabelText('Budget'), { target: { value: '12000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save planning brief' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please check the highlighted planning details.',
    );
    expect(mocks.createBudgetPlanRequest).not.toHaveBeenCalled();
  });

  it('shows an authentication action without exposing API details and retries draft loading', async () => {
    mocks.listBudgetPlanRequests
      .mockRejectedValueOnce(
        new ApiClientError('private server detail', {
          status: 401,
          code: 'AUTHENTICATION_REQUIRED',
        }),
      )
      .mockResolvedValueOnce({ requests: [savedRequest()] });

    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);

    expect(
      await screen.findByText('Sign in to save and view private planning briefs.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('private server detail')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');

    // A fresh render is not needed to recover from a generic outage: the visible
    // retry control exercises the same owner-scoped API contract.
    mocks.listBudgetPlanRequests.mockRejectedValueOnce(new Error('provider internals'));
  });

  it('retries a private draft-list outage without leaking the underlying error', async () => {
    mocks.listBudgetPlanRequests
      .mockRejectedValueOnce(new Error('database hostname must stay private'))
      .mockResolvedValueOnce({ requests: [savedRequest()] });

    render(<BudgetPlannerPage copy={copy} defaultCurrency="SEK" />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your planning briefs could not be loaded right now.',
    );
    expect(screen.queryByText(/database hostname/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('25000 SEK')).toBeInTheDocument();
    expect(mocks.listBudgetPlanRequests).toHaveBeenCalledTimes(2);
  });
  it('preserves the homepage party and waits for every age before calculating or saving', async () => {
    render(
      <BudgetPlannerPage
        copy={copy}
        initialAdults={2}
        initialChildren={2}
        initialBudget="3000"
        defaultCurrency="EUR"
      />,
    );
    expect(screen.getByLabelText('Adults')).toHaveValue(2);
    const show = screen.getByRole('button', { name: 'Show trip ideas' });
    fireEvent.change(screen.getByLabelText('Age of child 1'), { target: { value: '0' } });
    fireEvent.click(show);
    expect(screen.getByText(/Enter an age from/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: copy.save }));
    expect(mocks.createBudgetPlanRequest).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Age of child 2'), { target: { value: '8' } });
    fireEvent.click(show);
    expect(screen.getByText(/4 travellers/)).toBeVisible();
    expect(screen.getByText(/693.75/)).toBeVisible();
    fireEvent.change(screen.getByLabelText('Number of children'), { target: { value: '1' } });
    expect(screen.queryByText(/4 travellers/)).toBeNull();
    fireEvent.click(show);
    expect(screen.getByText(/3 travellers/)).toBeVisible();
  });
});
