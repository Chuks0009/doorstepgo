import { it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) } }));

it('applies cached admin prices over the defaults', async () => {
  localStorage.setItem('dsg:prices', JSON.stringify({ 'tier.moto-standard.minFare': 999, 'product.rice-50': 90000, 'fees.bookingFee': 0, 'interstate.lagos-unizik.oldFare': null, 'bogus.key': 5 }));
  const ps = await import('@/services/priceSettings');
  const { findTier } = await import('@/data/services');
  const { findProduct } = await import('@/data/market');
  const { pricing } = await import('@/config/pricing');
  const { interstateRoutes } = await import('@/config/interstate');
  expect(findTier('moto-standard')!.minFare).toBe(999);
  expect(findProduct('rice-50')!.price).toBe(90000);
  expect(pricing.bookingFee).toBe(0);
  expect(interstateRoutes.find((r) => r.id === 'lagos-unizik')!.oldFare).toBeUndefined();
  expect(ps.getPriceOverrides()).not.toHaveProperty('bogus.key');
  const f = ps.priceFields.find((x) => x.key === 'tier.moto-standard.minFare')!;
  expect(f.defaultValue).toBe(400);
}, 60000);

it('renders the admin pricing page', async () => {
  const { ToastProvider } = await import('@/context/ToastContext');
  const { default: Page } = await import('@/pages/admin/Pricing');
  render(<ToastProvider><Page /></ToastProvider>);
  expect(screen.getByRole('heading', { name: 'Prices' })).toBeTruthy();
  expect(screen.getAllByText('Base fare').length).toBeGreaterThan(5);
  expect((screen.getByLabelText('Minimum fare', { selector: '#price-tier\\.moto-standard\\.minFare' }) as HTMLInputElement).value).toBe('999');
}, 60000);
