import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { PlacePhoto, VisitLinks } from '../../src/features/destinations/place-visit.jsx';

const place = { name: 'Nobel Prize Museum', latitude: 59.325, longitude: 18.071 };
it('keeps directions and official visitor information when a photo fails', () => {
  const { container } = render(
    <>
      <PlacePhoto place={place} />
      <VisitLinks place={place} locale="sv" />
    </>,
  );
  const photo = container.querySelector('img');
  if (!photo) throw new Error('Expected museum photo');
  expect(photo).toHaveAttribute('loading', 'lazy');
  fireEvent.error(photo);
  expect(photo).not.toBeVisible();
  expect(screen.getByRole('link', { name: /Vägbeskrivning/ })).toHaveAttribute(
    'href',
    'https://www.google.com/maps/dir/?api=1&destination=59.325,18.071',
  );
  expect(screen.getByRole('link', { name: /Besöksinformation/ })).toHaveAttribute(
    'href',
    'https://www.nobelprizemuseum.se/en/plan-your-visit/',
  );
});
it.each([
  { ...place, latitude: 60 },
  { ...place, name: 'Nobel Prize Museum Cafe' },
])('avoids a false match for %j', (other) => {
  const { container } = render(
    <>
      <PlacePhoto place={other} />
      <VisitLinks place={other} locale="en" />
    </>,
  );
  expect(container.querySelector('img')).toBeNull();
  expect(screen.getAllByRole('link')).toHaveLength(1);
});
it.each([null, NaN, 91])('omits directions for invalid latitude %s', (latitude) => {
  render(<VisitLinks place={{ ...place, latitude }} locale="en" />);
  expect(screen.queryByRole('link')).toBeNull();
});
it.each([
  'Nationalmuseum',
  'Tre Kronor',
  'Medelhavsmuseet',
  'Livrustkammaren',
  'Judiska muséet',
  'Konstakademien',
  'Gustav III:s antikmuseum',
])('credits the Stockholm photo for %s and removes its caption on failure', (name) => {
  const { container } = render(
    <PlacePhoto place={{ name, latitude: 59.327, longitude: 18.071 }} />,
  );
  const img = container.querySelector('img');
  if (!img) throw new Error('Missing photo');
  expect(img.src).toContain('https://upload.wikimedia.org/');
  expect(screen.getByRole('link', { name: /^CC / }).getAttribute('href')).toMatch(
    /^https:\/\/creativecommons.org\/licenses\//,
  );
  fireEvent.error(img);
  expect(container.querySelector('figure')).toBeNull();
});
it.each([
  ['Skattkammaren', 59.326, 18.072],
  ['Forum för levande historia', 59.325, 18.068],
  ['Postmuseum', 59.323, 18.069],
  ['Bergrummet', 59.326, 18.082],
  ['Stockholm Toy Museum', 59.326, 18.082],
  ['Dansmuseet', 59.33, 18.065],
  ['Bellmanhuset', 59.319, 18.067],
  ['Arkitektur- och designcentrum', 59.326, 18.085],
  ['Almgrens Sidenväveri & Museum', 59.317, 18.071],
  ['Hallwylska palatset', 59.333, 18.073],
  ['Avicii Experience', 59.333, 18.064],
  ['H M Konungens Hovstall', 59.333, 18.079],
  ['Scenkonstmuseet', 59.334, 18.077],
])('shows a credited image only near %s', (name, latitude, longitude) => {
  const { container, rerender } = render(<PlacePhoto place={{ name, latitude, longitude }} />);
  expect(container.querySelector('img')).toHaveAttribute(
    'src',
    expect.stringContaining('upload.wikimedia.org'),
  );
  expect(screen.getAllByRole('link')).toHaveLength(2);
  rerender(<PlacePhoto place={{ name, latitude: latitude + 1, longitude }} />);
  expect(container.querySelector('img')).toBeNull();
});
it.each([
  ['Gamla stan', 59.325, 18.071],
  ['Storkyrkan', 59.32576, 18.07039],
  ['Järnpojke', 59.32551, 18.07235],
  ['Upplands runinskrifter 53', 59.32473, 18.07],
  ['Olaus Petri', 59.32586, 18.07097],
  ['Charles I', 51.50733, -0.12765],
  ['Trafalgar Square', 51.50845, -0.12845],
  ["Nelson's Column", 51.50776, -0.12793],
  ['Admiralty Arch', 51.5068, -0.1288],
  ['Point zéro des Routes de France', 48.8534, 2.34879],
  ['Charlemagne et ses leudes', 48.85309, 2.34822],
  ['Cathédrale Notre-Dame de Paris', 48.853, 2.349],
  ['Notre-Dame Forecourt - John Paul II Square', 48.85324, 2.3484],
  ['Water House', 6.4526, 3.39099],
  ['Monument in honour of Oshodi Tapa', 6.45487, 3.39834],
  ['Lighthouse Beach', 6.39425, 3.39188],
])('limits the %s photograph to the matched attraction', (name, latitude, longitude) => {
  const { container, rerender } = render(<PlacePhoto place={{ name, latitude, longitude }} />);
  expect(container.querySelector('img')).toHaveAttribute(
    'src',
    expect.stringContaining('upload.wikimedia.org'),
  );
  expect(screen.getAllByRole('link')).toHaveLength(2);
  rerender(<PlacePhoto place={{ name, latitude, longitude: longitude + 1 }} />);
  expect(container.querySelector('img')).toBeNull();
});

it('offers a localised photo search without inventing directions when coordinates are missing', () => {
  render(
    <VisitLinks
      place={{ name: 'Art & Design', latitude: null, longitude: null }}
      locale="sv"
      photoLocation="Malmö"
    />,
  );
  const link = screen.getByRole('link', { name: 'Sök bilder · Art & Design' });
  expect(link).toHaveAttribute(
    'href',
    'https://www.google.com/search?tbm=isch&q=Art%20%26%20Design%20Malm%C3%B6',
  );
  expect(screen.getAllByRole('link')).toHaveLength(1);
});

it.each(['museum', 'beach'])(
  'keeps an illustrated %s card when location photos are missing',
  (kind) => {
    for (let index = 0; index < 5; index++) {
      const { container, unmount } = render(
        <PlacePhoto place={{ name: 'Unknown' }} kind={kind} index={index} locale="sv" />,
      );
      const img = container.querySelector('img');
      if (!img) throw new Error('Missing sample');
      expect(img.src).toContain('upload.wikimedia.org');
      expect(container).toHaveTextContent('Exempelbild');
      fireEvent.error(img);
      expect(container.querySelector('img')?.src).toContain('images.unsplash.com');
      expect(container).toHaveTextContent('Exempelbild');
      unmount();
    }
  },
);
it('shows a labelled example only after a matched museum image fails', () => {
  const { container } = render(<PlacePhoto place={place} kind="museum" />);
  expect(container).not.toHaveTextContent('Illustrative photo');
  const image = container.querySelector('img');
  if (!image) throw new Error('Missing matched image');
  fireEvent.error(image);
  expect(container).toHaveTextContent('Illustrative photo');
  expect(container.querySelector('img')).toBeInTheDocument();
});

it.each(['bars', 'nightclubs'])('replaces failed %s images and keeps the example label', (kind) => {
  const { container } = render(<PlacePhoto place={{ name: 'Local venue' }} kind={kind} />);
  const img = container.querySelector('img');
  if (!img) throw new Error('Missing nightlife photo');
  const original = img.src;
  expect(original).toContain('images.unsplash.com');
  fireEvent.error(img);
  expect(container.querySelector('img')?.src).toContain('images.unsplash.com');
  expect(container.querySelector('img')?.src).not.toEqual(original);
  expect(container).toHaveTextContent('Illustrative photo');
});

it.each(['museum', 'beach', 'bars'])(
  'keeps the %s card and directions when both remote examples fail',
  (kind) => {
    const venue = { name: 'Unknown venue', latitude: 59.33, longitude: 18.06 };
    const { container } = render(
      <>
        <PlacePhoto place={venue} kind={kind} locale="sv" />
        <VisitLinks place={venue} locale="sv" photoLocation="Stockholm" />
      </>,
    );

    // Simulate a complete image provider outage without making network requests.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const photo = container.querySelector('img');
      if (!photo) throw new Error('Expected remote photo candidate');
      fireEvent.error(photo);
    }

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('Bild saknas')).toBeVisible();
    expect(screen.queryByText('Exempelbild')).toBeNull();
    expect(screen.getByRole('link', { name: 'Vägbeskrivning · Unknown venue' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&destination=59.33,18.06',
    );
    expect(screen.getByRole('link', { name: 'Sök bilder · Unknown venue' })).toBeVisible();
  },
);
