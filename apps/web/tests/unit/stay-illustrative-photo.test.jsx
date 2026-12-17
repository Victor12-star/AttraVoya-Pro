import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  illustrativeStayImage,
  StayIllustrativePhoto,
} from '../../src/features/stays/stay-illustrative-photo.jsx';
import { stayCategories } from '../../src/features/stays/stay-catalog.js';

describe('Illustrative stay photography', () => {
  it.each(['HOTEL', 'HOSTEL', 'GUEST_HOUSE', 'SHORT_TERM_RENTAL', 'COTTAGE'])(
    'uses the existing curated image for %s',
    (type) => {
      expect(illustrativeStayImage(type)).toBe(
        stayCategories.find((category) => category.type === type).image,
      );
    },
  );

  it('labels examples without making a real gallery available', () => {
    const { container } = render(<StayIllustrativePhoto type="HOSTEL" />);
    expect(screen.getByText('Illustrative photo')).toBeVisible();
    expect(screen.getByText('Property photos are not available from this provider.')).toBeVisible();
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('removes a broken example and retains the honest missing-photo notice', () => {
    const { container } = render(<StayIllustrativePhoto type="COTTAGE" />);
    fireEvent.error(container.querySelector('img'));
    expect(container.querySelector('img')).toBeNull();
    expect(screen.queryByText('Illustrative photo')).toBeNull();
    expect(screen.getByText('Property photos are not available from this provider.')).toBeVisible();
  });

  it('localizes the illustrative label', () => {
    render(<StayIllustrativePhoto locale="sv" />);
    expect(screen.getByText('Illustrationsbild')).toBeVisible();
  });
});
