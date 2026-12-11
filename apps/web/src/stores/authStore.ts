import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '@qmr/shared-types';
import { authApi, tokenStore } from '@qmr/api-client';

type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'unauthenticated';

interface AuthState {
  user: User | null;
  status: AuthStatus;
  error: string | null;
  set_user: (user: User | null) => void;
  set_status: (status: AuthStatus) => void;
  hydrate: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      status: 'idle',
      error: null,

      set_user: (user) => set({ user, status: user ? 'authenticated' : 'unauthenticated' }),
      set_status: (status) => set({ status }),

      hydrate: async () => {
        if (!tokenStore.get()) {
          set({ user: null, status: 'unauthenticated' });
          return;
        }
        if (get().status === 'authenticated') return;
        set({ status: 'loading' });
        try {
          const user = await authApi.me();
          set({ user, status: 'authenticated', error: null });
        } catch {
          tokenStore.clear();
          set({ user: null, status: 'unauthenticated' });
        }
      },

      logout: async () => {
        await authApi.logout();
        set({ user: null, status: 'unauthenticated', error: null });
      },
    }),
    {
      name: 'qmr_auth',
      partialize: (state) => ({ user: state.user }),
    },
  ),
);

export const selectIsStaff = (state: AuthState): boolean =>
  Boolean(state.user && state.user.role !== 'CUSTOMER');
