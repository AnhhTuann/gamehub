import { ApolloError, gql } from '@apollo/client';
import { client } from '../apollo';
import { LOGIN, REGISTER } from '../graphql/mutations';
import { anonymousSession, SessionUser, useAuthStore } from '../store/useAuthStore';

const SESSION = gql`
  query BrowserSession {
    me { id email name role }
    canViewAdmin
    sessionExpiresAt
  }
`;
const LOGOUT = gql`mutation BrowserLogout { logout }`;
const LOGOUT_ALL = gql`mutation BrowserLogoutAll { logoutAll }`;

let inFlight: Promise<void> | undefined;
let epoch = 0;

export function isUnauthenticated(error: unknown) {
  return error instanceof ApolloError &&
    error.graphQLErrors.some(item => item.extensions.code === 'UNAUTHENTICATED');
}

export function expireSession() {
  epoch += 1;
  useAuthStore.setState({ ...anonymousSession, status: 'EXPIRED' });
  void client.clearStore();
}

export function restoreSession() {
  if (inFlight) return inFlight;
  const state = useAuthStore.getState();
  const generation = epoch;
  if (state.status !== 'INITIALIZING') useAuthStore.setState({ status: 'REFRESHING' });
  inFlight = (async () => {
    try {
      const { data } = await client.query<{
        me: SessionUser; canViewAdmin: boolean; sessionExpiresAt: string;
      }>({ query: SESSION, fetchPolicy: 'no-cache' });
      if (generation !== epoch) return;
      if (state.user && state.user.id !== data.me.id) await client.clearStore();
      if (generation !== epoch) return;
      useAuthStore.setState({
        user: data.me,
        canViewAdmin: data.canViewAdmin,
        expiresAt: data.sessionExpiresAt,
        status: 'AUTHENTICATED',
      });
    } catch (error) {
      if (generation !== epoch) return;
      useAuthStore.setState({
        ...anonymousSession,
        status: isUnauthenticated(error) ? (state.user ? 'EXPIRED' : 'ANONYMOUS') : 'ERROR',
      });
      if (state.user) await client.clearStore();
    }
  })().finally(() => { inFlight = undefined; });
  return inFlight;
}

export async function authenticate(mode: 'login' | 'register', variables: {
  email: string;
  password: string;
  name?: string;
}) {
  await inFlight;
  epoch += 1;
  await client.mutate({ mutation: mode === 'login' ? LOGIN : REGISTER, variables, fetchPolicy: 'no-cache' });
  await client.clearStore();
  await restoreSession();
  if (useAuthStore.getState().status !== 'AUTHENTICATED') throw new Error('Unable to verify session');
}

export async function signOut(all = false) {
  const userId = useAuthStore.getState().user?.id;
  epoch += 1;
  useAuthStore.setState({ ...anonymousSession, status: 'REFRESHING' });
  try {
    await client.mutate({
      mutation: all ? LOGOUT_ALL : LOGOUT,
      fetchPolicy: 'no-cache',
      context: userId ? { headers: { 'X-GameHub-Account': userId } } : undefined,
    });
    useAuthStore.setState({ ...anonymousSession, status: 'ANONYMOUS' });
  } catch (error) {
    useAuthStore.setState({ ...anonymousSession, status: isUnauthenticated(error) ? 'EXPIRED' : 'ERROR' });
  } finally {
    await client.clearStore();
  }
}
