import { create } from 'zustand';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

type SessionStatus = 'INITIALIZING' | 'ANONYMOUS' | 'AUTHENTICATED' | 'REFRESHING' | 'EXPIRED' | 'ERROR';

interface AuthState {
  status: SessionStatus;
  user: SessionUser | null;
  canViewAdmin: boolean;
  expiresAt: string | null;
}

export const anonymousSession = {
  user: null,
  canViewAdmin: false,
  expiresAt: null,
};

export const useAuthStore = create<AuthState>(() => ({
  ...anonymousSession,
  status: 'INITIALIZING',
}));
