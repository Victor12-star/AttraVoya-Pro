import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SandboxFlightReview } from '../../src/features/flights/flight-sandbox-review.jsx';
import { SandboxTravelFlow } from '../../src/features/flights/sandbox-travel-flow.jsx';
import { SandboxFlightResults } from '../../src/features/flights/travel-sandbox-results.jsx';

const now = Date.parse('2030-01-01T12:00:00Z');
const sandbox = { provider: 'duffel', mode: 'TEST', bookable: false };
const view = {
  ...sandbox,
  currency: 'GBP',
  totalAmount: '123.45',
  expiresAt: '2030-01-01T13:00:00Z',
  slices: [
    {
      segments: [
        {
          origin: 'ARN',
          destination: 'LHR',
          operatingCarrier: 'Fixture airline',
          departingAt: '2030-02-01T10:00:00',
          arrivingAt: '2030-02-01T12:00:00',
        },
      ],
    },
  ],
};
const selected = {
  ...view,
  reference: 'a'.repeat(43),
  referenceExpiresAt: '2030-01-01T12:05:00Z',
};
const response = {
  ...view,
  totalAmount: '140.00',
  previousTotalAmount: '123.45',
  priceStatus: 'REFRESHED_TEST',
  priceChanged: true,
  availabilityGuaranteed: false,
  reviewReference: 'b'.repeat(43),
  reviewReferenceExpiresAt: selected.referenceExpiresAt,
};

describe('isolated flight review display', () => {
  it('renders secure search results without provider identifiers', () => {
    render(<SandboxFlightResults response={{ ...sandbox, offers: [selected] }} now={now} />);
    expect(screen.getByText('123.45 GBP')).toBeInTheDocument();
    expect(screen.queryByText(selected.reference)).not.toBeInTheDocument();
  });

  it('filters a selection whose reference has expired before the offer', () => {
    const later = now + 300_001;
    render(<SandboxFlightResults response={{ ...sandbox, offers: [selected] }} now={later} />);
    expect(screen.getByText('No current test results.')).toBeInTheDocument();
  });

  it('displays the refreshed fare and clearly excludes optional services', () => {
    render(<SandboxFlightReview response={response} selected={selected} now={now} />);
    expect(screen.getByText('140.00 GBP')).toBeInTheDocument();
    expect(screen.getByText(/Previously selected test fare: 123.45 GBP/)).toBeInTheDocument();
    expect(screen.getByText('The fare has changed since selection.')).toBeInTheDocument();
    const optional = screen.getByText(/Additional baggage and other services are not included/);
    expect(optional).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('rejects mismatched prices, currency, itinerary, expiry and live status', () => {
    const invalid = [
      { ...response, bookable: true },
      { ...response, currency: 'USD' },
      { ...response, previousTotalAmount: '100.00' },
      { ...response, priceChanged: false },
      { ...response, reviewReference: selected.reference },
      { ...response, reviewReferenceExpiresAt: '2030-01-01T12:06:00Z' },
      { ...response, reviewReferenceExpiresAt: '2030-01-01T11:59:00Z' },
      { ...response, slices: [] },
    ];
    const { rerender } = render(
      <SandboxFlightReview response={response} selected={selected} now={now} />,
    );
    for (const value of invalid) {
      rerender(<SandboxFlightReview response={value} selected={selected} now={now} />);
      expect(screen.getByRole('status')).toHaveTextContent('review is unavailable');
      expect(screen.queryByText('140.00 GBP')).not.toBeInTheDocument();
    }
  });

  it('displays Swedish text for unchanged prices', () => {
    const unchanged = { ...response, totalAmount: '123.45', priceChanged: false };
    render(<SandboxFlightReview response={unchanged} selected={selected} now={now} locale="sv" />);
    expect(screen.getByText('Priset har inte ändrats.')).toBeInTheDocument();
  });
});

const bag = {
  optionIndex: 0,
  unitAmount: '15.25',
  currency: 'GBP',
  maximumQuantity: 2,
  passengerPositions: [1],
  segmentPositions: [1],
};

it('starts empty, blocks overlapping services and resets on refresh', () => {
  const baggageOptions = [bag, { ...bag, optionIndex: 1 }];
  const props = { selected, now, response: { ...response, baggageOptions } };
  const { rerender } = render(<SandboxFlightReview {...props} />);
  const [first, second] = screen.getAllByRole('combobox');
  expect(first).toHaveValue('0');
  fireEvent.change(first, { target: { value: '2' } });
  expect(second).toBeDisabled();
  expect(screen.getByText('Estimated total: 170.50 GBP')).toBeInTheDocument();
  const updated = { ...props.response, reviewReference: 'c'.repeat(43) };
  rerender(<SandboxFlightReview {...props} response={updated} />);
  expect(screen.getByText('Estimated total: 140.00 GBP')).toBeInTheDocument();
});

it('withholds baggage totals for mismatched currency or unknown segments', () => {
  const bad = [
    { ...bag, currency: 'USD' },
    { ...bag, segmentPositions: [2] },
  ];
  for (const item of bad) {
    const review = { ...response, baggageOptions: [item] };
    const view = render(<SandboxFlightReview response={review} selected={selected} now={now} />);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByText(/Estimated total/)).not.toBeInTheDocument();
    view.unmount();
  }
});

it.each(['140.00', '155.25'])(
  'checks the server total %s against selected positions',
  async (previewTotal) => {
    const review = { ...response, baggageOptions: [bag] };
    const validateDraft = vi.fn().mockResolvedValue({
      ...sandbox,
      validationStatus: 'DRAFT_VALIDATED',
      passengerCount: 1,
      budgetPreview: {
        basis: 'RECORDED_SPEND_PLUS_TEST_FLIGHT',
        currency: 'GBP',
        flightTotal: '155.25',
        remainingSpendable: '0.00',
        aboveSpendable: '12.50',
        aboveTotal: '0.00',
      },
      baggagePreview: {
        ...sandbox,
        availabilityGuaranteed: false,
        currency: 'GBP',
        fareTotal: '140.00',
        selectedServiceCount: 1,
        selectedBaggageTotal: '15.25',
        previewTotal,
      },
    });
    const props = { response: review, selected, now, validateDraft };
    render(<SandboxFlightReview {...props} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check total' }));
    expect(validateDraft).toHaveBeenCalledWith({
      reference: review.reviewReference,
      baggageSelections: [{ optionIndex: 0, quantity: 1 }],
    });
    if (previewTotal === '155.25') {
      expect(await screen.findByText('Test total verified.')).toBeInTheDocument();
      expect(screen.getByRole('combobox')).toBeDisabled();
      expect(screen.getByText(/Outstanding commitments are excluded/)).toBeInTheDocument();
      expect(screen.getByText('Above spendable budget: 12.50 GBP')).toBeInTheDocument();
      expect(screen.queryByText(/Above total budget/)).not.toBeInTheDocument();
      return;
    }
    expect(await screen.findByRole('alert')).toHaveTextContent('Refresh the flight price.');
    expect(screen.queryByText(/Above spendable budget/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Estimated total/)).not.toBeInTheDocument();
  },
);

it('allows separate bags on one leg while excluding overlapping family options', () => {
  const baggageOptions = [
    bag,
    { ...bag, optionIndex: 1, passengerPositions: [2] },
    { ...bag, optionIndex: 2, passengerPositions: [1, 2] },
  ];
  const review = { ...response, passengerCount: 2, baggageOptions };
  render(<SandboxFlightReview response={review} selected={selected} now={now} />);
  const [first, second, shared] = screen.getAllByRole('combobox');
  expect(second).toHaveAccessibleName(/Passenger 2/);
  fireEvent.change(first, { target: { value: '1' } });
  expect(second).toBeEnabled();
  expect(shared).toBeDisabled();
  fireEvent.change(second, { target: { value: '2' } });
  expect(screen.getByText('Estimated total: 185.75 GBP')).toBeInTheDocument();
});

it('hides choices outside the reviewed family', () => {
  const review = {
    ...response,
    passengerCount: 2,
    baggageOptions: [{ ...bag, passengerPositions: [3] }],
  };
  render(<SandboxFlightReview response={review} selected={selected} now={now} />);
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});

it('combines current same-currency quotes without adding a deposit or duplicating baggage', () => {
  const review = { ...response, baggageOptions: [bag] };
  const room = {
    propertyName: 'Hotel',
    roomName: 'Double',
    checkIn: '2030-02-01',
    checkOut: '2030-02-04',
    rooms: 1,
    totalAmount: '400.23',
    currency: 'GBP',
  };
  const quote = {
    ...room,
    ...sandbox,
    priceStatus: 'QUOTED_TEST',
    priceChanged: false,
    rateExpiresAt: '2030-01-01T12:02:00Z',
    taxes: null,
    fees: null,
    deposit: { amount: '100.00', currency: 'GBP' },
    dueAtAccommodation: null,
  };
  const stay = { selected: room, response: quote, reviewReference: review.reviewReference };
  const props = { response: review, selected, now, stay };
  const { rerender } = render(<SandboxFlightReview {...props} />);
  expect(screen.getByText('Flight, selected bags and stay: 540.23 GBP')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } });
  expect(screen.getByText('Flight, selected bags and stay: 570.73 GBP')).toBeInTheDocument();
  for (const change of [
    { currency: 'EUR' },
    { checkIn: '2030-02-02' },
    { totalAmount: '400.231' },
    { rateExpiresAt: '2030-01-01T11:59:00Z' },
  ]) {
    const bad = { ...stay, response: { ...quote, ...change }, selected: { ...room, ...change } };
    rerender(<SandboxFlightReview {...props} stay={bad} />);
    expect(screen.queryByText(/Flight, selected bags and stay/)).not.toBeInTheDocument();
  }
  rerender(<SandboxFlightReview {...props} stay={{ ...stay, reviewReference: 'stale' }} />);
  expect(screen.queryByText(/Flight, selected bags and stay/)).not.toBeInTheDocument();
});

it.each([
  ['500.00', '0.00', '0.00', '99.77', true],
  ['400.23', '0.00', '0.00', '0.00', true],
  ['350.00', '0.00', '0.00', '0.00', true],
  ['0.00', '15.00', '0.00', '0.00', true],
  ['0.00', '150.00', '50.00', '0.00', true],
  ['350.00', '0.00', '0.00', '0.00', false],
])(
  'checks combined budget with %s available and %s above spendable',
  async (remainingSpendable, aboveSpendable, aboveTotal, left, allowed) => {
    const review = { ...response, baggageOptions: [bag] };
    const room = {
      propertyName: 'Hotel',
      roomName: 'Double',
      checkIn: '2030-02-01',
      checkOut: '2030-02-04',
      rooms: 1,
      totalAmount: '400.23',
      currency: 'GBP',
    };
    const stay = {
      selected: room,
      reviewReference: review.reviewReference,
      response: {
        ...room,
        ...sandbox,
        priceStatus: 'QUOTED_TEST',
        priceChanged: false,
        rateExpiresAt: '2030-01-01T12:02:00Z',
        taxes: null,
        fees: null,
        deposit: null,
        dueAtAccommodation: null,
      },
    };
    const validateDraft = async () => ({
      ...sandbox,
      passengerCount: 1,
      validationStatus: 'DRAFT_VALIDATED',
      baggagePreview: {
        ...sandbox,
        availabilityGuaranteed: false,
        selectedServiceCount: 0,
        currency: 'GBP',
        fareTotal: '140.00',
        selectedBaggageTotal: '0.00',
        previewTotal: '140.00',
      },
      budgetPreview: {
        basis: 'RECORDED_SPEND_PLUS_TEST_FLIGHT',
        currency: 'GBP',
        flightTotal: '140.00',
        remainingSpendable,
        aboveSpendable,
        aboveTotal,
        ...(allowed ? { stayAllowance: { protectedReserve: '100.00' } } : {}),
      },
    });
    const props = { response: review, selected, now, stay, validateDraft };
    const { rerender } = render(<SandboxFlightReview {...props} />);
    expect(screen.queryByText(/Remaining after reserve and stay/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Check total' }));
    await screen.findByText('Test total verified.');
    if (!allowed) {
      expect(screen.getByText(/Check recorded accommodation/)).toBeInTheDocument();
      expect(screen.queryByText(/Remaining after reserve and stay/)).not.toBeInTheDocument();
      return;
    }
    expect(screen.getByText(`Remaining after reserve and stay: ${left} GBP`)).toBeInTheDocument();
    if (remainingSpendable === '350.00') {
      expect(screen.getByText(/Reduce costs by at least 50.23 GBP/)).toBeInTheDocument();
      expect(screen.getByText(/at most 350.00 GBP/)).toBeInTheDocument();
    } else if (remainingSpendable === '0.00') {
      expect(screen.getByText(/Compare flight dates/)).toBeInTheDocument();
      const excess = aboveTotal === '50.00' ? '450.23' : '315.23';
      expect(screen.getByText(`Above total budget with stay: ${excess} GBP`)).toBeInTheDocument();
    } else expect(screen.queryByText(/Reduce costs by/)).not.toBeInTheDocument();
    rerender(<SandboxFlightReview {...props} now={now + 121000} />);
    expect(screen.queryByText(/Remaining after reserve and stay/)).not.toBeInTheDocument();
  },
);

function linkedStay() {
  const selectedRoom = {
    propertyName: 'Lake House',
    roomName: 'Twin',
    checkIn: '2030-02-01',
    checkOut: '2030-02-04',
    rooms: 1,
    totalAmount: '400.23',
    currency: 'GBP',
  };
  return {
    selected: selectedRoom,
    reviewReference: response.reviewReference,
    response: {
      ...selectedRoom,
      ...sandbox,
      priceStatus: 'QUOTED_TEST',
      priceChanged: false,
      rateExpiresAt: '2030-01-01T12:02:00Z',
      taxes: null,
      fees: null,
      deposit: { amount: '30.00', currency: 'GBP' },
      dueAtAccommodation: null,
    },
  };
}

it('shows linked room details and deposits separately when optional baggage is unavailable', () => {
  const stay = linkedStay();
  const props = { response: { ...response, passengerCount: 2 }, selected, now, stay };
  const { rerender } = render(<SandboxFlightReview {...props} />);
  expect(screen.getByText('Lake House')).toBeInTheDocument();
  expect(screen.getByText('Travelers: 2')).toBeInTheDocument();
  expect(screen.getByText('30.00 GBP')).toBeInTheDocument();
  expect(
    screen.getByText('Flight and stay excluding extra baggage: 540.23 GBP'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  rerender(<SandboxFlightReview {...props} stay={{ ...stay, reviewReference: 'old' }} />);
  expect(screen.queryByText('Lake House')).not.toBeInTheDocument();
  expect(screen.queryByText(/540.23/)).not.toBeInTheDocument();
});

it('removes expired room details and then the fare without a parent render', () => {
  vi.useFakeTimers();
  try {
    render(
      <SandboxFlightReview
        response={{ ...response, baggageOptions: [bag] }}
        selected={selected}
        now={now}
        stay={linkedStay()}
        locale="sv"
      />,
    );
    expect(screen.getByText('Granska boendebokning')).toBeInTheDocument();
    expect(screen.getByText(/540.23 GBP/)).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(120000);
    });
    expect(screen.queryByText('Lake House')).not.toBeInTheDocument();
    expect(screen.queryByText(/540.23 GBP/)).not.toBeInTheDocument();
    expect(screen.getByRole('combobox')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(180000);
    });
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/inte tillgänglig/);
  } finally {
    vi.useRealTimers();
  }
});

function comparisonFixture() {
  const comparisonGroup = 'g'.repeat(43);
  const review = { ...response, comparisonGroup, passengerCount: 1, baggageOptions: [bag] };
  const stay = linkedStay();
  Object.assign(stay.response, {
    comparisonGroup,
    propertyName: stay.selected.propertyName,
    roomName: stay.selected.roomName,
  });
  const flight = {
    selected,
    response: { ...review, totalAmount: '110.09', reviewReference: 'c'.repeat(43) },
  };
  function room(name, totalAmount) {
    const change = { propertyName: name, totalAmount };
    return {
      ...stay,
      selected: { ...stay.selected, ...change },
      response: { ...stay.response, ...change },
    };
  }
  return {
    response: review,
    selected,
    now,
    stay,
    alternatives: {
      flights: [flight],
      stays: [
        room('Hill', '370.00'),
        room('Beach', '300.01'),
        room('Beach', '310.00'),
        room('Costly', '500.00'),
      ],
    },
  };
}

it('ranks distinct cheaper quotes and only marks a stay as fitting after budget validation', async () => {
  const props = comparisonFixture();
  const validateDraft = async () => ({
    ...sandbox,
    passengerCount: 1,
    validationStatus: 'DRAFT_VALIDATED',
    baggagePreview: {
      ...sandbox,
      availabilityGuaranteed: false,
      selectedServiceCount: 0,
      currency: 'GBP',
      fareTotal: '140.00',
      selectedBaggageTotal: '0.00',
      previewTotal: '140.00',
    },
    budgetPreview: {
      basis: 'RECORDED_SPEND_PLUS_TEST_FLIGHT',
      currency: 'GBP',
      flightTotal: '140.00',
      remainingSpendable: '300.01',
      aboveSpendable: '0.00',
      aboveTotal: '0.00',
      stayAllowance: { protectedReserve: '100.00' },
    },
  });
  const { rerender } = render(<SandboxFlightReview {...props} validateDraft={validateDraft} />);
  const rows = screen.getAllByRole('listitem');
  expect(rows).toHaveLength(3);
  expect(rows[0]).toHaveTextContent('Price difference 29.91 GBP');
  expect(rows[1]).toHaveTextContent('Beach · Twin · 300.01 GBP · Price difference 100.22 GBP');
  expect(rows[2]).toHaveTextContent('Hill');
  expect(screen.queryByText(/Fits remaining/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Check total' }));
  expect(await screen.findByText(/Fits remaining/)).toBeInTheDocument();
  expect(rows[2]).not.toHaveTextContent('Fits remaining');
  expect(screen.getByText('Lake House')).toBeInTheDocument();
  rerender(<SandboxFlightReview {...props} now={now + 121000} validateDraft={validateDraft} />);
  expect(screen.queryByText(/Beach/)).not.toBeInTheDocument();
});

it('ignores mismatched searches, passenger counts, expired fares and stale room links', () => {
  const props = comparisonFixture();
  const flight = props.alternatives.flights[0];
  const flights = [
    { comparisonGroup: 'x'.repeat(43) },
    { passengerCount: 2 },
    { reviewReferenceExpiresAt: '2030-01-01T11:59:00Z' },
    { totalAmount: '111.009' },
    { bookable: true },
  ].map((change) => ({ ...flight, response: { ...flight.response, ...change } }));
  const room = props.alternatives.stays[0];
  const stays = [
    { ...room, reviewReference: 'old' },
    { ...room, response: { ...room.response, comparisonGroup: 'x'.repeat(43) } },
    { ...room, response: { ...room.response, roomName: 'different' } },
  ];
  render(<SandboxFlightReview {...props} alternatives={{ flights, stays }} />);
  expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
});

it('reviews secure results once and clears bags and the prior budget on a flight switch', async () => {
  const data = comparisonFixture();
  const cheaper = { ...selected, reference: 'd'.repeat(43) };
  const reviewFlight = vi.fn(async ({ reference }) =>
    reference === selected.reference ? data.response : data.alternatives.flights[0].response,
  );
  const validateDraft = async () => ({
    ...sandbox,
    passengerCount: 1,
    validationStatus: 'DRAFT_VALIDATED',
    baggagePreview: {
      ...sandbox,
      availabilityGuaranteed: false,
      selectedServiceCount: 1,
      currency: 'GBP',
      fareTotal: '140.00',
      selectedBaggageTotal: '15.25',
      previewTotal: '155.25',
    },
    budgetPreview: {
      basis: 'RECORDED_SPEND_PLUS_TEST_FLIGHT',
      currency: 'GBP',
      flightTotal: '155.25',
      remainingSpendable: '300.01',
      aboveSpendable: '0.00',
      aboveTotal: '0.00',
      stayAllowance: { protectedReserve: '100.00' },
    },
  });
  const props = {
    now,
    sessionScope: 'one',
    search: { ...sandbox, offers: [selected, cheaper] },
    reviewFlight,
    validateDraft,
    stays: [{ ...data.stay, selectedByTraveler: true }, ...data.alternatives.stays],
  };
  render(<SandboxTravelFlow {...props} />);
  fireEvent.click(screen.getAllByRole('button', { name: /Review flight/ })[1]);
  await screen.findByText('110.09 GBP');
  fireEvent.click(screen.getByText('Back to flights'));
  fireEvent.click(screen.getAllByRole('button', { name: /Review flight/ })[0]);
  await screen.findByText('Lake House');
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '1' } });
  fireEvent.click(screen.getByText('Check total'));
  await screen.findByText('Test total verified.');
  fireEvent.click(screen.getByRole('button', { name: /Choose stay · Beach/ }));
  expect(screen.getByText('Beach')).toBeInTheDocument();
  expect(screen.getByText(/Flight, selected bags and stay: 455.26 GBP/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Choose flight/ }));
  expect(screen.getByRole('combobox')).toHaveValue('0');
  expect(screen.queryByText(/Remaining after reserve/)).not.toBeInTheDocument();
  expect(screen.queryByText('Beach')).not.toBeInTheDocument();
  expect(screen.getByText('110.09 GBP')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Back to flights'));
  expect(screen.getAllByRole('button', { name: /Review flight/ })[0]).toBeDisabled();
  expect(reviewFlight).toHaveBeenCalledTimes(2);
  expect(reviewFlight).toHaveBeenCalledWith({ reference: cheaper.reference });
});

it('discards late refreshes across sessions and blocks retry of a failed reference', async () => {
  let finish;
  const reviewFlight = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockRejectedValueOnce(new Error('private'));
  const props = { now, search: { ...sandbox, offers: [selected] }, reviewFlight };
  const { rerender } = render(<SandboxTravelFlow {...props} sessionScope="one" />);
  fireEvent.click(screen.getByRole('button', { name: /Review flight/ }));
  expect(screen.getByRole('button')).toBeDisabled();
  rerender(<SandboxTravelFlow {...props} sessionScope="two" />);
  await act(async () => {
    finish(response);
  });
  expect(screen.queryByText('Flight price review')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Search again');
  expect(screen.queryByText(/private/)).not.toBeInTheDocument();
  expect(screen.getByRole('button')).toBeDisabled();
});

it('requires an explicit room choice and allows removing it without another flight refresh', async () => {
  const data = comparisonFixture();
  const reviewFlight = vi.fn(async () => data.response);
  const props = {
    now,
    sessionScope: 'one',
    search: { ...sandbox, offers: [selected] },
    reviewFlight,
    stays: [data.stay],
  };
  render(<SandboxTravelFlow {...props} />);
  fireEvent.click(screen.getByRole('button', { name: /Review flight/ }));
  fireEvent.click(await screen.findByText('Select accommodation'));
  expect(screen.queryByText('Accommodation booking review')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Lake House/ }));
  expect(screen.getByText('Accommodation booking review')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove stay' }));
  expect(screen.queryByText(/Flight, selected bags and stay/)).not.toBeInTheDocument();
  expect(reviewFlight).toHaveBeenCalledOnce();
});

function enterTraveler(position, birthDate) {
  for (const [field, value] of [
    ['Given name', ' Test '],
    ['Family name', 'Traveler'],
    ['Date of birth', birthDate],
  ]) {
    fireEvent.change(screen.getByLabelText([field, position].join(' ')), { target: { value } });
  }
}

it('checks ages before consuming a family draft and preserves child baggage positions', async () => {
  const reviewFlight = vi.fn(async () => ({
    ...response,
    party: { adults: 1, childAges: [5] },
    passengerCount: 2,
    baggageOptions: [{ ...bag, passengerPositions: [2] }],
  }));
  const validateDraft = vi.fn(async () => ({
    ...sandbox,
    passengerCount: 2,
    adults: 1,
    children: 1,
    validationStatus: 'DRAFT_VALIDATED',
    baggagePreview: {
      ...sandbox,
      availabilityGuaranteed: false,
      selectedServiceCount: 1,
      currency: 'GBP',
      fareTotal: '140.00',
      selectedBaggageTotal: '15.25',
      previewTotal: '155.25',
    },
  }));
  const props = {
    now,
    sessionScope: 'one',
    search: { ...sandbox, offers: [selected] },
    reviewFlight,
    validateDraft,
  };
  render(<SandboxTravelFlow {...props} />);
  fireEvent.click(screen.getByRole('button', { name: /Review flight/ }));
  await screen.findByText('Passenger details');
  enterTraveler(1, '1990-02-01');
  enterTraveler(2, '2021-06-01');
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '1' } });
  fireEvent.click(screen.getByText('Validate passengers'));
  expect(screen.getByRole('alert')).toHaveTextContent(/Check names and age/);
  expect(validateDraft).not.toHaveBeenCalled();
  enterTraveler(2, '2024-06-01');
  fireEvent.click(screen.getByText('Validate passengers'));
  await screen.findByText('Test total verified.');
  expect(validateDraft).toHaveBeenCalledExactlyOnceWith({
    reference: response.reviewReference,
    baggageSelections: [{ optionIndex: 0, quantity: 1 }],
    passengers: [
      {
        passengerPosition: 1,
        type: 'adult',
        givenName: 'Test',
        familyName: 'Traveler',
        birthDate: '1990-02-01',
      },
      {
        passengerPosition: 2,
        type: 'child',
        givenName: 'Test',
        familyName: 'Traveler',
        birthDate: '2024-06-01',
      },
    ],
  });
  expect(screen.queryByLabelText('Given name 1')).not.toBeInTheDocument();
});

it('validates passengers without inventing a baggage price', async () => {
  const validateDraft = vi.fn(async () => ({
    ...sandbox,
    passengerCount: 1,
    adults: 1,
    children: 0,
    validationStatus: 'DRAFT_VALIDATED',
  }));
  const props = {
    now,
    selected,
    response: {
      ...response,
      passengerCount: 1,
      party: { adults: 1, childAges: [] },
      baggageOptions: null,
    },
    validateDraft,
  };
  render(<SandboxFlightReview {...props} />);
  enterTraveler(1, '1990-02-01');
  fireEvent.click(screen.getByText('Validate passengers'));
  await screen.findByText('Passengers validated.');
  expect(validateDraft.mock.calls[0]).toEqual([
    expect.not.objectContaining({ baggageSelections: expect.anything() }),
  ]);
  expect(screen.queryByText(/Estimated total/)).not.toBeInTheDocument();
});

it('drops passenger details on flight and session changes', async () => {
  const reviewFlight = vi.fn(async () => ({
    ...response,
    party: { adults: 1, childAges: [] },
    passengerCount: 1,
  }));
  const props = {
    now,
    sessionScope: 'one',
    search: { ...sandbox, offers: [selected] },
    reviewFlight,
    validateDraft: vi.fn(),
  };
  const { rerender } = render(<SandboxTravelFlow {...props} />);
  fireEvent.click(screen.getByRole('button', { name: /Review flight/ }));
  await screen.findByText('Passenger details');
  enterTraveler(1, '1990-02-01');
  fireEvent.click(screen.getByText('Back to flights'));
  fireEvent.click(screen.getByRole('button', { name: /Review flight/ }));
  expect(screen.getByLabelText('Given name 1')).toHaveValue('');
  enterTraveler(1, '1990-02-01');
  rerender(<SandboxTravelFlow {...props} sessionScope="two" />);
  expect(screen.queryByLabelText('Given name 1')).not.toBeInTheDocument();
  expect(props.validateDraft).not.toHaveBeenCalled();
});
