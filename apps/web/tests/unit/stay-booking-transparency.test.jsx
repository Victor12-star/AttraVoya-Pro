import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import {
  propertyWebsite,
  StayBookingTransparency,
} from '../../src/features/destinations/stay-booking-transparency.jsx';

it.each([null, 'javascript:alert(1)', 'https://user:pass@example.com/', '//example.com'])(
  'rejects unsafe or incomplete directory websites: %s',
  (value) => {
    expect(propertyWebsite(value)).toBeNull();
  },
);

it('discloses that an external directory website is not a verified checkout partner', () => {
  render(<StayBookingTransparency website="https://example.com/" />);
  expect(screen.getByText('Booking and payment are not available here.')).toBeVisible();
  expect(screen.getByText(/Not a verified booking partner/)).toBeVisible();
  expect(screen.getByText('example.com')).toBeVisible();
  const link = screen.getByRole('link', { name: 'Website' });
  expect(link).toHaveAttribute('href', 'https://example.com/');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
});

it('warns about unencrypted external websites without claiming booking capability', () => {
  render(<StayBookingTransparency website="http://example.com/" />);
  expect(screen.getByText(/Do not enter payment details there/)).toBeVisible();
});

it('keeps booking unavailable when no usable website exists', () => {
  render(<StayBookingTransparency website="javascript:bad" />);
  expect(screen.getByText('No usable property website supplied.')).toBeVisible();
  expect(screen.queryByRole('link')).toBeNull();
});

it('preserves booking and payment warnings in Arabic and isolates external domain direction', () => {
  render(<StayBookingTransparency website="http://example.com/" locale="ar" />);
  expect(screen.getByRole('region', { name: 'معلومات الحجز' })).toBeVisible();
  expect(screen.getByText('الحجز والدفع غير متاحين هنا.')).toBeVisible();
  expect(screen.getByText(/ليس شريك حجز معتمدًا/)).toBeVisible();
  expect(screen.getByText(/لا تدخل بيانات الدفع فيه/)).toBeVisible();
  expect(screen.getByText('example.com')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByRole('link')).toHaveAttribute('rel', 'noopener noreferrer');
});
