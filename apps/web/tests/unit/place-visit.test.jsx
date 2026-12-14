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
