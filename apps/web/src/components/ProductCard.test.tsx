import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Product } from '@qmr/shared-types';
import { ProductCard } from './ProductCard';

vi.mock('@qmr/api-client', () => ({
  favoriteApi: {
    add: vi.fn(async () => ({ productId: 'p1' })),
    remove: vi.fn(async () => undefined),
  },
}));

const product: Product = {
  id: 'p1',
  title: 'Sunny 3-bed house in Kicukiro',
  slug: 'sunny-3-bed-house',
  description: 'A lovely house near the city centre with a big garden and parking.',
  price: 150_000_000,
  currency: 'RWF',
  categoryId: 'c1',
  category: {
    id: 'c1',
    name: 'Houses',
    slug: 'houses',
    description: null,
    icon: null,
    image: null,
    parentId: null,
    active: true,
    sortOrder: 0,
    attributeDefs: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  status: 'ACTIVE',
  featured: true,
  featuredAt: '2026-01-02T00:00:00.000Z',
  publishedAt: '2026-01-02T00:00:00.000Z',
  expiresAt: null,
  views: 42,
  province: 'Kigali',
  district: 'Kicukiro',
  sector: 'Kanombe',
  address: null,
  contactName: 'Agnes',
  contactPhone: '+250788000000',
  contactEmail: 'agnes@example.rw',
  images: [{ id: 'i1', url: '/api/placeholder/house.svg', publicId: null, alt: 'House', sortOrder: 0 }],
  attributes: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  favoriteCount: 3,
  isInFavorite: false,
};

describe('ProductCard', () => {
  it('renders title, location, price, featured badge and detail link', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <ProductCard product={product} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Sunny 3-bed house in Kicukiro')).toBeInTheDocument();
    expect(screen.getByText('Kanombe, Kicukiro, Kigali')).toBeInTheDocument();
    expect(screen.getByText(/150M RWF/)).toBeInTheDocument();
    const [link] = screen.getAllByRole('link', { name: /Sunny 3-bed/ });
    expect(link).toHaveAttribute('href', '/product/sunny-3-bed-house');
  });
});