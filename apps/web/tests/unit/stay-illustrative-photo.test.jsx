import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StayExteriorPhoto } from '../../src/features/stays/stay-illustrative-photo.jsx';

const credit = {
  directory: '1/12',
  file: 'Hotel_exterior.jpg',
  author: 'Creator',
  license: 'by-sa/4.0',
};

describe('Property exterior photography', () => {
  it('does not present an unrelated image when no exterior is available', () => {
    const { container } = render(<StayExteriorPhoto />);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('Property photos are not available from this provider.')).toBeVisible();
  });

  it('displays the actual source and licence without a supplier gallery', () => {
    render(<StayExteriorPhoto name="Hotel" credit={credit} />);
    expect(screen.getByRole('img', { name: 'Hotel — Exterior' })).toHaveAttribute(
      'src',
      'https://upload.wikimedia.org/wikipedia/commons/thumb/1/12/Hotel_exterior.jpg/960px-Hotel_exterior.jpg',
    );
    expect(screen.getByRole('link', { name: 'Creator' })).toHaveAttribute(
      'href',
      'https://commons.wikimedia.org/wiki/File:Hotel_exterior.jpg',
    );
    expect(screen.getByRole('link', { name: 'CC BY-SA 4.0' })).toHaveAttribute(
      'href',
      'https://creativecommons.org/licenses/by-sa/4.0/',
    );
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('removes a broken image rather than substituting a generic bedroom', () => {
    const { container } = render(<StayExteriorPhoto name="Hotel" credit={credit} />);
    fireEvent.error(screen.getByRole('img'));
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('Property photos are not available from this provider.')).toBeVisible();
  });

  it('localizes the exterior description', () => {
    render(<StayExteriorPhoto name="Hotel" credit={credit} locale="sv" />);
    expect(screen.getByRole('img', { name: 'Hotel — Exteriör' })).toBeVisible();
  });
});

describe('Official property photography', () => {
  const official = {
    source: 'official',
    assetPath: '/stay-media/example-hotel.jpg',
    sourceUrl: 'https://example.com/hotel/gallery',
    author: 'Example Hotel',
  };

  it('displays the local approved asset and links its hotel source', () => {
    render(<StayExteriorPhoto name="Example Hotel" credit={official} />);
    expect(screen.getByRole('img', { name: 'Example Hotel — Exterior' })).toHaveAttribute(
      'src',
      official.assetPath,
    );
    expect(screen.getByRole('link', { name: 'Example Hotel' })).toHaveAttribute(
      'href',
      official.sourceUrl,
    );
    expect(screen.queryByText('Wikimedia Commons')).toBeNull();
  });

  it('rejects a remote image URL presented as an official local asset', () => {
    const unsafe = { ...official, assetPath: 'https://example.com/hotel.jpg' };
    render(<StayExteriorPhoto name="Example Hotel" credit={unsafe} />);
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('rejects an unsafe source link even when the asset path is local', () => {
    const unsafe = { ...official, sourceUrl: 'javascript:alert(1)' };
    render(<StayExteriorPhoto name="Example Hotel" credit={unsafe} />);
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('shows the neutral placeholder if the approved local asset fails to load', () => {
    render(<StayExteriorPhoto name="Example Hotel" credit={official} />);
    fireEvent.error(screen.getByRole('img'));
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('Property photos are not available from this provider.')).toBeVisible();
  });
});
