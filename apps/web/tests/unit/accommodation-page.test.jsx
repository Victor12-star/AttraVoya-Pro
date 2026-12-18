import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getNearbyAccommodation: vi.fn(),
  findStayExteriorPhotos: vi.fn(),
}));

vi.mock('../../src/lib/api-client.js', () => ({
  apiClient: {
    getNearbyAccommodation: mocks.getNearbyAccommodation,
  },
}));

vi.mock('../../src/features/stays/stay-exterior-photos.js', async (importOriginal) => ({
  ...(await importOriginal()),
  findStayExteriorPhotos: mocks.findStayExteriorPhotos,
}));

const { AccommodationPage, requestAccommodation } =
  await import('../../src/features/destinations/accommodation-page.jsx');

const messages = {
  common: {
    loading: 'Loading…',
    unavailable: 'Temporarily unavailable',
    retry: 'Retry',
  },
  home: { exploreCta: 'Explore destinations' },
};

const destination = {
  provider: 'geoapify',
  externalId: 'place-stockholm',
  name: 'Stockholm',
  state: 'Stockholm County',
  countryCode: 'SE',
  countryDisplayName: 'Sweden',
  latitude: 59.3293,
  longitude: 18.0686,
  timeZone: 'Europe/Stockholm',
  slug: 'stockholm-se',
};

function accommodationResponse() {
  return {
    accommodation: {
      provider: 'geoapify',
      fetchedAt: '2026-09-04T19:45:00.000Z',
      inventoryDataAvailable: false,
      results: [
        {
          provider: 'geoapify',
          externalId: 'hotel-one',
          name: 'Example Hotel',
          formattedAddress: 'Stockholm, Sweden',
          latitude: 59.34,
          longitude: 18.07,
          distanceMeters: 1800,
          website: 'https://example.com/',
          accommodationType: 'HOTEL',
          livePrice: null,
          liveAvailability: null,
          photos: [],
        },
        {
          provider: 'geoapify',
          externalId: 'hostel-two',
          name: 'Central Hostel',
          formattedAddress: 'Stockholm, Sweden',
          latitude: 59.33,
          longitude: 18.06,
          distanceMeters: 620,
          website: 'javascript:alert(1)',
          accommodationType: 'HOSTEL',
          livePrice: null,
          liveAvailability: null,
          photos: [],
        },
      ],
    },
  };
}

function accommodationPhotoResponse() {
  return {
    accommodation: {
      provider: 'authorized-stay-provider',
      fetchedAt: '2026-09-08T10:00:00.000Z',
      inventoryDataAvailable: true,
      results: [
        {
          provider: 'authorized-stay-provider',
          externalId: 'hotel-with-media',
          name: 'Example Hotel',
          formattedAddress: 'Stockholm, Sweden',
          latitude: 59.34,
          longitude: 18.07,
          distanceMeters: 1800,
          accommodationType: 'HOTEL',
          photos: [
            {
              id: 'exterior',
              url: 'https://media.example.com/hotel/exterior.jpg',
              thumbnailUrl: 'https://media.example.com/hotel/exterior-thumb.jpg',
              category: 'EXTERIOR',
              alt: 'Example Hotel exterior',
              provider: 'Authorized Stay Provider',
              attribution: 'Authorized Stay Provider media',
            },
            {
              id: 'room',
              url: 'https://media.example.com/hotel/room.jpg',
              category: 'ROOM',
              alt: 'Example Hotel room interior',
              provider: 'Authorized Stay Provider',
            },
            {
              id: 'bed',
              url: 'https://media.example.com/hotel/bed.jpg',
              category: 'BED',
              alt: 'Example Hotel bed',
              provider: 'Authorized Stay Provider',
            },
            {
              id: 'unsafe',
              url: 'javascript:alert(1)',
              category: 'ROOM',
              alt: 'Unsafe image',
            },
          ],
        },
      ],
    },
  };
}

describe('AccommodationPage', () => {
  beforeEach(() => {
    mocks.findStayExteriorPhotos.mockReset();
    mocks.findStayExteriorPhotos.mockResolvedValue(new Map());
    mocks.getNearbyAccommodation.mockReset();
    mocks.getNearbyAccommodation.mockResolvedValue(accommodationResponse());
  });

  it('resets local result filters and sorting without requesting new inventory', async () => {
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);
    const panel = await screen.findByRole('region', { name: 'Refine current results' });
    const controls = within(panel);
    const reset = controls.getByRole('button', { name: 'Reset result filters and sorting' });
    expect(reset).toBeDisabled();
    const distance = controls.getByRole('combobox', { name: 'Distance from selected destination' });
    fireEvent.change(distance, { target: { value: '1000' } });
    expect(screen.queryByRole('heading', { name: 'Example Hotel' })).toBeNull();
    fireEvent.change(controls.getByRole('combobox', { name: 'Sort accommodation' }), {
      target: { value: 'name' },
    });
    expect(reset).toBeEnabled();
    fireEvent.click(reset);
    expect(screen.getByRole('heading', { name: 'Example Hotel' })).toBeVisible();
    expect(controls.getByRole('combobox', { name: 'Sort accommodation' })).toHaveValue('nearest');
    expect(reset).toBeDisabled();
    expect(mocks.getNearbyAccommodation).toHaveBeenCalledTimes(1);
  });

  it('preserves local refinements across gallery interactions without fetching again', async () => {
    mocks.getNearbyAccommodation.mockResolvedValue(accommodationPhotoResponse());
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);

    const panel = await screen.findByRole('region', { name: 'Refine current results' });
    const controls = within(panel);
    const distance = controls.getByRole('combobox', { name: 'Distance from selected destination' });
    const sort = controls.getByRole('combobox', { name: 'Sort accommodation' });
    fireEvent.change(distance, { target: { value: '3000' } });
    fireEvent.change(sort, { target: { value: 'reverse' } });

    fireEvent.click(screen.getByRole('button', { name: 'View photos: Example Hotel' }));
    expect(await screen.findByRole('dialog', { name: 'Example Hotel photos' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Next photo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close photos' }));

    expect(distance).toHaveValue('3000');
    expect(sort).toHaveValue('reverse');
    expect(screen.getByRole('heading', { name: 'Example Hotel' })).toBeVisible();
    expect(mocks.getNearbyAccommodation).toHaveBeenCalledTimes(1);
  });

  it('retains the property actions in the responsive result card', async () => {
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);
    const heading = await screen.findByRole('heading', { name: 'Example Hotel' });
    const card = heading.closest('article');
    expect(card).not.toBeNull();
    const controls = within(card);
    expect(controls.getByRole('button', { name: 'View details: Example Hotel' })).toBeVisible();
    expect(controls.getByRole('button', { name: 'Compare: Example Hotel' })).toBeVisible();
    expect(controls.getByRole('button', { name: 'Save stay: Example Hotel' })).toBeVisible();
    expect(controls.getByRole('link', { name: /Directions/ })).toBeVisible();
    expect(controls.getByRole('link', { name: 'Website' })).toBeVisible();
  });

  it('opens the exact property from a fresh directory response', async () => {
    mocks.getNearbyAccommodation.mockResolvedValue(accommodationPhotoResponse());
    render(
      <AccommodationPage
        destination={destination}
        locale="en"
        messages={messages}
        initialProperty={{
          provider: 'authorized-stay-provider',
          externalId: 'hotel-with-media',
        }}
      />,
    );
    expect(await screen.findByRole('heading', { name: 'Example Hotel' })).toBeVisible();
    expect(screen.getByText('True Stay Cost')).toBeVisible();
    expect(mocks.getNearbyAccommodation).toHaveBeenCalledTimes(1);
  });

  it('does not open a property with a matching ID from a different provider', async () => {
    mocks.getNearbyAccommodation.mockResolvedValue(accommodationPhotoResponse());
    render(
      <AccommodationPage
        destination={destination}
        locale="en"
        messages={messages}
        initialProperty={{ provider: 'other-provider', externalId: 'hotel-with-media' }}
      />,
    );
    expect(await screen.findByText(/not in the current search results/)).toBeVisible();
    expect(screen.queryByText('True Stay Cost')).toBeNull();
    expect(screen.getByRole('button', { name: 'View details: Example Hotel' })).toBeVisible();
  });

  it('compares properties from the same result set without requesting new inventory', async () => {
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Compare: Example Hotel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Compare: Central Hostel' }));
    expect(screen.getByRole('table')).toBeVisible();
    expect(screen.getByRole('columnheader', { name: /Example Hotel/ })).toBeVisible();
    expect(screen.getByRole('rowheader', { name: 'Total price' })).toBeVisible();
    expect(mocks.getNearbyAccommodation).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Clear comparison' }));
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByRole('button', { name: 'Compare: Example Hotel' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('compares real provider photos and uses the existing media failure handling', async () => {
    const response = accommodationPhotoResponse();
    response.accommodation.results.push(accommodationResponse().accommodation.results[1]);
    mocks.getNearbyAccommodation.mockResolvedValue(response);
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Compare: Example Hotel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Compare: Central Hostel' }));
    const table = screen.getByRole('table');
    const image = within(table).getByRole('img', { name: 'Example Hotel exterior' });
    expect(image).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(image).toHaveAttribute('src', 'https://media.example.com/hotel/exterior-thumb.jpg');
    expect(within(table).getByText('Authorized Stay Provider media')).toBeVisible();
    expect(within(table).getAllByRole('img')).toHaveLength(1);
    fireEvent.error(image);
    expect(image).toHaveAttribute('src', 'https://media.example.com/hotel/exterior.jpg');
    fireEvent.error(image);
    expect(within(table).getByRole('img', { name: 'Example Hotel room interior' })).toBeVisible();
    expect(mocks.getNearbyAccommodation).toHaveBeenCalledTimes(1);
  });

  it('renders real lodging locations without inventing live inventory or property photos', async () => {
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);

    expect(
      screen.getByRole('heading', { name: 'Places to stay near Stockholm', level: 1 }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Example Hotel', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Central Hostel', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('620 m')).toBeInTheDocument();
    expect(screen.getByText('1.8 km')).toBeInTheDocument();
    expect(screen.getByText('Geoapify')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Location data only. Live room prices and availability are not connected yet.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText('Property photos are not available from this provider.'),
    ).toHaveLength(2);
    expect(document.querySelectorAll('img')).toHaveLength(0);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Website' })).toHaveAttribute(
      'href',
      'https://example.com/',
    );
    expect(document.querySelector('a[href^="javascript:"]')).toBeNull();
    expect(screen.queryByRole('link', { name: /Check official website for photos/ })).toBeNull();

    expect(mocks.getNearbyAccommodation).toHaveBeenCalledWith(
      {
        latitude: 59.3293,
        longitude: 18.0686,
        radiusMeters: 10000,
        limit: 24,
        language: 'en',
        types: [],
      },
      { signal: expect.any(AbortSignal) },
    );
  });

  it.each([
    ['Hotels', 'HOTEL'],
    ['Guest houses', 'GUEST_HOUSE'],
    ['Hostels', 'HOSTEL'],
    ['Apartments & rentals', 'SHORT_TERM_RENTAL'],
    ['Cabins & cottages', 'COTTAGE'],
  ])('searches and displays only %s before restoring all stays', async (label, type) => {
    const response = accommodationResponse();
    const [hotel] = response.accommodation.results;
    response.accommodation.results = [
      { ...hotel, externalId: 'wanted', name: 'Selected property', accommodationType: type },
      { ...hotel, externalId: 'unrelated', name: 'Unrelated property', accommodationType: 'OTHER' },
    ];
    mocks.getNearbyAccommodation.mockResolvedValue(response);
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);
    await screen.findByRole('heading', { name: 'Unrelated property' });

    const button = screen.getByRole('button', { name: label });
    fireEvent.click(button);
    await waitFor(() =>
      expect(mocks.getNearbyAccommodation).toHaveBeenLastCalledWith(
        expect.objectContaining({ types: [type] }),
        { signal: expect.any(AbortSignal) },
      ),
    );
    expect(await screen.findByRole('heading', { name: 'Selected property' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Unrelated property' })).toBeNull();
    expect(button).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'All stays' }));
    expect(await screen.findByRole('heading', { name: 'Unrelated property' })).toBeVisible();
    expect(mocks.getNearbyAccommodation).toHaveBeenLastCalledWith(
      expect.objectContaining({ types: [] }),
      { signal: expect.any(AbortSignal) },
    );
  });

  it.each(['HOTEL', 'HOSTEL', 'UNSUPPORTED'])(
    'applies only supported initial directory filters: %s',
    async (initialType) => {
      render(
        <AccommodationPage
          destination={destination}
          locale="en"
          messages={messages}
          initialType={initialType}
        />,
      );
      await waitFor(() => {
        expect(mocks.getNearbyAccommodation).toHaveBeenCalledWith(
          expect.objectContaining({
            types: initialType === 'UNSUPPORTED' ? [] : [initialType],
          }),
          { signal: expect.any(AbortSignal) },
        );
      });
    },
  );

  it('offers directions for real property coordinates without inventing missing distances', async () => {
    const response = accommodationResponse();
    response.accommodation.results[1].latitude = null;
    response.accommodation.results[1].longitude = null;
    response.accommodation.results[1].distanceMeters = null;
    mocks.getNearbyAccommodation.mockResolvedValue(response);
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);

    const directions = await screen.findByRole('link', { name: 'Directions · Example Hotel' });
    expect(directions).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&destination=59.34,18.07',
    );
    expect(screen.queryByRole('link', { name: 'Directions · Central Hostel' })).toBeNull();
    expect(screen.queryByText('0 m')).toBeNull();
  });

  it('links nearby discovery to valid property coordinates, not the city center', async () => {
    const response = accommodationResponse();
    response.accommodation.results[1].latitude = null;
    response.accommodation.results[1].longitude = null;
    mocks.getNearbyAccommodation.mockResolvedValue(response);
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);
    fireEvent.click(await screen.findByRole('button', { name: 'View details: Example Hotel' }));
    const link = screen.getByRole('link', { name: 'Useful places near Example Hotel' });
    const url = new URL(link.getAttribute('href'), 'https://example.test');
    expect(url.pathname).toBe('/nearby');
    expect(url.searchParams.get('nearLat')).toBe('59.34');
    expect(url.searchParams.get('nearLng')).toBe('18.07');
    expect(url.searchParams.get('name')).toBe('Stockholm');
    fireEvent.click(screen.getByRole('button', { name: 'Back to results' }));
    fireEvent.click(screen.getByRole('button', { name: 'View details: Central Hostel' }));
    expect(screen.queryByRole('link', { name: 'Useful places near Central Hostel' })).toBeNull();
  });

  it('opens property details and restores the current results without another request', async () => {
    mocks.getNearbyAccommodation.mockResolvedValue(accommodationPhotoResponse());
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);
    const trigger = await screen.findByRole('button', { name: 'View details: Example Hotel' });
    fireEvent.click(trigger);
    const back = screen.getByRole('button', { name: 'Back to results' });
    expect(back).toHaveFocus();
    expect(screen.getAllByRole('img')).toHaveLength(3);
    const gallery = screen.getByRole('button', { name: 'View photos (3)' });
    fireEvent.click(gallery);
    expect(await screen.findByRole('dialog', { name: 'Example Hotel photos' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Close photos' }));
    expect(gallery).toHaveFocus();
    fireEvent.click(back);
    expect(screen.getByRole('button', { name: 'View details: Example Hotel' })).toHaveFocus();
    expect(mocks.getNearbyAccommodation).toHaveBeenCalledTimes(1);
  });

  it('offers the matched official website when a property has no usable photograph', async () => {
    const response = accommodationResponse();
    Object.assign(response.accommodation.results[0], {
      name: 'Niro Apart Hotel',
      formattedAddress: 'Mariebergsgatan 26, 112 19 Stockholm, Sweden',
    });
    mocks.getNearbyAccommodation.mockResolvedValue(response);
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);
    const link = await screen.findByRole('link', { name: /Check official website for photos/ });
    expect(link).toHaveAttribute('href', 'https://www.niroapart.se/');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.queryByRole('img')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'View details: Niro Apart Hotel' }));
    expect(screen.getByRole('link', { name: /Check official website for photos/ })).toHaveAttribute(
      'href',
      'https://www.niroapart.se/',
    );
  });

  it('reveals the official website fallback after the licensed image fails to load', async () => {
    const response = accommodationResponse();
    Object.assign(response.accommodation.results[0], {
      name: 'Niro Apart Hotel',
      formattedAddress: 'Mariebergsgatan 26, 112 19 Stockholm, Sweden',
    });
    mocks.getNearbyAccommodation.mockResolvedValue(response);
    mocks.findStayExteriorPhotos.mockImplementation(async (stays) => {
      const hotel = stays.find((stay) => stay.name === 'Niro Apart Hotel');
      return new Map([
        [
          hotel.key,
          { directory: '1/12', file: 'Hotel_exterior.jpg', author: 'Creator', license: 'by/4.0' },
        ],
      ]);
    });
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);
    const photo = await screen.findByRole('img', { name: 'Niro Apart Hotel — Exterior' });
    expect(screen.queryByRole('link', { name: /Check official website for photos/ })).toBeNull();
    fireEvent.error(photo);
    expect(screen.getByRole('link', { name: /Check official website for photos/ })).toHaveAttribute(
      'href',
      'https://www.niroapart.se/',
    );
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('shows a matched exterior without exposing an invented supplier gallery', async () => {
    mocks.findStayExteriorPhotos.mockImplementation(async (stays) => {
      const hotel = stays.find((stay) => stay.name === 'Example Hotel');
      return new Map([
        [
          hotel.key,
          { directory: '1/12', file: 'Hotel_exterior.jpg', author: 'Creator', license: 'by/4.0' },
        ],
      ]);
    });
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);
    const photo = await screen.findByRole('img', { name: 'Example Hotel — Exterior' });
    expect(photo).toHaveAttribute('src', expect.stringContaining('Hotel_exterior.jpg'));
    expect(screen.getByRole('link', { name: 'Creator' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /View photos/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'View details: Example Hotel' }));
    expect(screen.getByRole('img', { name: 'Example Hotel — Exterior' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /View photos/ })).toBeNull();
  });

  it('keeps property details usable without provider photos', async () => {
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);
    const trigger = await screen.findByRole('button', { name: 'View details: Central Hostel' });
    fireEvent.click(trigger);
    expect(screen.getByRole('heading', { name: 'Central Hostel' })).toBeVisible();
    expect(screen.getByText('Property photos are not available from this provider.')).toBeVisible();
    expect(document.querySelector('img')).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByRole('button', { name: /View photos/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back to results' }));
    expect(screen.getByRole('heading', { name: 'Example Hotel' })).toBeVisible();
  });

  it('shows provider-supplied exterior, room and bed photos in an accessible gallery', async () => {
    mocks.getNearbyAccommodation.mockResolvedValue(accommodationPhotoResponse());

    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);

    await screen.findByRole('heading', { name: 'Example Hotel', level: 2 });
    expect(screen.getByRole('img', { name: 'Example Hotel exterior' })).toHaveAttribute(
      'src',
      'https://media.example.com/hotel/exterior-thumb.jpg',
    );
    expect(screen.queryByRole('img', { name: 'Unsafe image' })).not.toBeInTheDocument();

    screen.getByRole('button', { name: 'View photos: Example Hotel' }).click();

    const dialog = await screen.findByRole('dialog', { name: 'Example Hotel photos' });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole('img', { name: 'Example Hotel exterior' })).toHaveAttribute(
      'src',
      'https://media.example.com/hotel/exterior.jpg',
    );
    expect(screen.getByText('Exterior')).toBeInTheDocument();
    expect(screen.getByText('1 of 3')).toBeInTheDocument();
    expect(screen.getByText('Photo source: Authorized Stay Provider media')).toBeInTheDocument();

    screen.getByRole('button', { name: 'Next photo' }).click();
    expect(
      await screen.findByRole('img', { name: 'Example Hotel room interior' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Room')).toBeInTheDocument();
    expect(screen.getByText('2 of 3')).toBeInTheDocument();

    screen.getByRole('button', { name: 'Next photo' }).click();
    expect(await screen.findByRole('img', { name: 'Example Hotel bed' })).toBeInTheDocument();
    expect(screen.getByText('Bed')).toBeInTheDocument();
    expect(screen.getByText('3 of 3')).toBeInTheDocument();

    screen.getByRole('button', { name: 'Close photos' }).click();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('rejects insecure media, falls back from unsafe thumbnails and protects referrers', async () => {
    const response = accommodationPhotoResponse();
    const photos = response.accommodation.results[0].photos;
    photos[0].thumbnailUrl = 'http://media.example.com/hotel/exterior-thumb.jpg';
    photos[1].id = photos[0].id;
    photos.push(
      {
        id: 'http',
        url: 'http://media.example.com/hotel/insecure.jpg',
        alt: 'Insecure image',
      },
      {
        id: 'credentials',
        url: 'https://user:pass@media.example.com/hotel/private.jpg',
        alt: 'Credential-bearing image',
      },
    );
    mocks.getNearbyAccommodation.mockResolvedValue(response);
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);

    const cover = await screen.findByRole('img', { name: 'Example Hotel exterior' });
    expect(cover).toHaveAttribute('referrerpolicy', 'no-referrer');
    fireEvent.click(screen.getByRole('button', { name: 'View photos: Example Hotel' }));
    const dialog = await screen.findByRole('dialog', { name: 'Example Hotel photos' });
    expect(screen.getByText('1 of 3')).toBeVisible();
    const images = Array.from(dialog.querySelectorAll('img'));
    expect(images.length).toBeGreaterThan(1);
    expect(images.every((image) => image.getAttribute('referrerpolicy') === 'no-referrer')).toBe(
      true,
    );
    expect(images.every((image) => image.src.startsWith('https://media.example.com/'))).toBe(true);
    expect(images.some((image) => image.src.includes('exterior-thumb'))).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Next photo' }));
    expect(await screen.findByRole('img', { name: 'Example Hotel room interior' })).toBeVisible();
  });

  it('falls back across failed provider photos instead of leaving broken hotel media', async () => {
    mocks.getNearbyAccommodation.mockResolvedValue(accommodationPhotoResponse());

    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);

    await screen.findByRole('heading', { name: 'Example Hotel', level: 2 });
    const cover = screen.getByRole('img', { name: 'Example Hotel exterior' });
    expect(cover).toHaveAttribute('src', 'https://media.example.com/hotel/exterior-thumb.jpg');
    fireEvent.error(cover);
    expect(cover).toHaveAttribute('src', 'https://media.example.com/hotel/exterior.jpg');
    fireEvent.error(cover);
    expect(
      await screen.findByRole('img', { name: 'Example Hotel room interior' }),
    ).toBeInTheDocument();

    fireEvent.error(screen.getByRole('img', { name: 'Example Hotel room interior' }));
    expect(await screen.findByRole('img', { name: 'Example Hotel bed' })).toBeInTheDocument();

    fireEvent.error(screen.getByRole('img', { name: 'Example Hotel bed' }));
    expect(
      await screen.findByText('Property photos are not available from this provider.'),
    ).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View photos' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'View photos: Example Hotel' }),
    ).not.toBeInTheDocument();
  });

  it('restores keyboard focus to the control that opened the hotel photo gallery', async () => {
    mocks.getNearbyAccommodation.mockResolvedValue(accommodationPhotoResponse());

    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);

    await screen.findByRole('heading', { name: 'Example Hotel', level: 2 });
    const trigger = screen.getByRole('button', { name: 'View photos' });
    trigger.focus();
    trigger.click();

    const closeButton = await screen.findByRole('button', { name: 'Close photos' });
    await waitFor(() => expect(closeButton).toHaveFocus());
    closeButton.click();

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    });
  });

  it('keeps Tab and Shift+Tab focus inside the hotel photo gallery', async () => {
    mocks.getNearbyAccommodation.mockResolvedValue(accommodationPhotoResponse());

    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);

    await screen.findByRole('heading', { name: 'Example Hotel', level: 2 });
    screen.getByRole('button', { name: 'View photos' }).click();

    const closeButton = await screen.findByRole('button', { name: 'Close photos' });
    const nextButton = screen.getByRole('button', { name: 'Next photo' });
    await waitFor(() => expect(closeButton).toHaveFocus());

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(nextButton).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Tab' });
    expect(closeButton).toHaveFocus();
  });

  it('refetches through the dedicated accommodation API when a supported type is selected', async () => {
    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);

    await screen.findByRole('heading', { name: 'Example Hotel', level: 2 });
    screen.getByRole('button', { name: 'Hotels' }).click();

    await waitFor(() =>
      expect(mocks.getNearbyAccommodation).toHaveBeenLastCalledWith(
        {
          latitude: 59.3293,
          longitude: 18.0686,
          radiusMeters: 10000,
          limit: 24,
          language: 'en',
          types: ['HOTEL'],
        },
        { signal: expect.any(AbortSignal) },
      ),
    );
    expect(screen.getByRole('button', { name: 'Hotels' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows an honest empty state when the provider returns no lodging locations', async () => {
    mocks.getNearbyAccommodation.mockResolvedValue({
      accommodation: {
        provider: 'geoapify',
        inventoryDataAvailable: false,
        results: [],
      },
    });

    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);

    expect(
      await screen.findByText('No lodging locations were found in this search area.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Example Hotel' })).not.toBeInTheDocument();
  });

  it('hides provider failure details and retries through the same accommodation contract', async () => {
    mocks.getNearbyAccommodation
      .mockRejectedValueOnce(new Error('secret provider details must never leak'))
      .mockResolvedValueOnce(accommodationResponse());

    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Accommodation locations could not be loaded right now.',
    );
    expect(screen.queryByText(/secret provider details/i)).not.toBeInTheDocument();

    screen.getByRole('button', { name: 'Retry' }).click();
    expect(
      await screen.findByRole('heading', { name: 'Example Hotel', level: 2 }),
    ).toBeInTheDocument();
    expect(mocks.getNearbyAccommodation).toHaveBeenCalledTimes(2);
  });

  it.each([{}, { accommodation: {} }, { accommodation: { results: [null] } }])(
    'reports malformed provider data as a retryable failure: %j',
    async (response) => {
      mocks.getNearbyAccommodation.mockResolvedValueOnce(response);
      render(<AccommodationPage destination={destination} locale="en" messages={messages} />);
      expect(await screen.findByRole('alert')).toBeVisible();
      expect(screen.queryByText('No lodging locations were found in this search area.')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      expect(await screen.findByRole('heading', { name: 'Example Hotel' })).toBeVisible();
    },
  );

  it('limits oversized provider responses to the requested directory result count', async () => {
    const response = accommodationResponse();
    const base = response.accommodation.results[0];
    response.accommodation.results = Array.from({ length: 60 }, (_, index) => ({
      ...base,
      externalId: `hotel-${index}`,
      name: `Provider Hotel ${index}`,
    }));
    mocks.getNearbyAccommodation.mockResolvedValue(response);

    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);

    expect(await screen.findByRole('heading', { name: 'Provider Hotel 23' })).toBeVisible();
    expect(screen.getAllByRole('heading', { name: /^Provider Hotel \d+$/ })).toHaveLength(24);
    expect(screen.queryByRole('heading', { name: 'Provider Hotel 24' })).toBeNull();
    expect(mocks.getNearbyAccommodation).toHaveBeenCalledTimes(1);
    expect(mocks.getNearbyAccommodation.mock.calls[0][0].limit).toBe(24);
  });

  it('ignores a delayed retry after the traveller selects another property type', async () => {
    let finishRetry;
    const pending = new Promise((resolve) => {
      finishRetry = resolve;
    });
    const filtered = accommodationResponse();
    filtered.accommodation.results = filtered.accommodation.results.slice(0, 1);
    mocks.getNearbyAccommodation
      .mockRejectedValueOnce(new Error('Unavailable'))
      .mockReturnValueOnce(pending)
      .mockResolvedValueOnce(filtered);

    render(<AccommodationPage destination={destination} locale="en" messages={messages} />);
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(mocks.getNearbyAccommodation).toHaveBeenCalledTimes(2));
    const retrySignal = mocks.getNearbyAccommodation.mock.calls[1][1].signal;
    fireEvent.click(screen.getByRole('button', { name: 'Hotels' }));
    expect(retrySignal.aborted).toBe(true);
    expect(await screen.findByRole('heading', { name: 'Example Hotel' })).toBeVisible();
    await act(async () => {
      finishRetry(accommodationResponse());
      await pending;
    });
    expect(screen.queryByRole('heading', { name: 'Central Hostel' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Hotels' })).toHaveAttribute('aria-pressed', 'true');
    expect(mocks.getNearbyAccommodation).toHaveBeenCalledTimes(3);
  });

  it('renders invalid destination state without calling the accommodation provider', async () => {
    render(<AccommodationPage destination={null} locale="en" messages={messages} />);

    expect(
      screen.getByRole('heading', { name: 'Temporarily unavailable', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore destinations' })).toHaveAttribute(
      'href',
      '/destinations',
    );
    await waitFor(() => expect(mocks.getNearbyAccommodation).not.toHaveBeenCalled());
  });
});

it('preserves exact supplier identity and does not collapse delimiter-colliding properties', async () => {
  const response = accommodationResponse();
  const base = response.accommodation.results[0];
  response.accommodation.results = [
    { ...base, provider: 'a:b', externalId: 'c', name: 'First Hotel' },
    { ...base, provider: 'a', externalId: 'b:c', name: 'Second Hotel' },
    { ...base, provider: 'a', externalId: 'b:c', name: 'Duplicate Hotel' },
    { ...base, externalId: ' hotel-one', name: 'Whitespace Hotel' },
    { ...base, externalId: 'hotel\u00001', name: 'Control Hotel' },
  ];
  mocks.getNearbyAccommodation.mockResolvedValue(response);
  const result = await requestAccommodation(destination, 'en', null);
  expect(result.status).toBe('success');
  const stays = result.data.stays;
  expect(stays.map((stay) => stay.name)).toEqual([
    'First Hotel',
    'Second Hotel',
    'Whitespace Hotel',
    'Control Hotel',
  ]);
  expect(new Set(stays.map((stay) => stay.key)).size).toBe(4);
  expect(stays.map((stay) => stay.externalId)).toEqual(['c', 'b:c', null, null]);
});
