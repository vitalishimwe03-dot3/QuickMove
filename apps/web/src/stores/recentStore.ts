import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Product } from '@qmr/shared-types';

const MAX_RECENT = 12;

interface RecentState {
  items: Product[];
  push: (product: Product) => void;
  clear: () => void;
}

/** Recently visited listings, kept in localStorage for the "Continue browsing" rail. */
export const useRecentStore = create<RecentState>()(
  persist(
    (set, get) => ({
      items: [],
      push: (product) => {
        const without = get().items.filter((item) => item.id !== product.id);
        set({ items: [product, ...without].slice(0, MAX_RECENT) });
      },
      clear: () => set({ items: [] }),
    }),
    { name: 'qmr_recent' },
  ),
);
