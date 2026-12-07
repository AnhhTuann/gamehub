import { ApolloClient, InMemoryCache, createHttpLink } from '@apollo/client';

import { setContext } from '@apollo/client/link/context';
import { useAuthStore } from './store/useAuthStore';

const accountLink = setContext((operation, { headers }) => {
  const userId = useAuthStore.getState().user?.id;
  if (!userId || headers?.['X-GameHub-Account'] || operation.operationName === 'BrowserSession') return {};
  return { headers: { ...headers, 'X-GameHub-Account': userId } };
});

const httpLink = createHttpLink({
  uri: import.meta.env.VITE_GRAPHQL_URL || 'http://127.0.0.1:4000/graphql',
  credentials: 'include',
});

export const client = new ApolloClient({
  link: accountLink.concat(httpLink),
  cache: new InMemoryCache(),
});
