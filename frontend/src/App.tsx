import { MotionConfig } from 'motion/react';
import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ApolloProvider } from '@apollo/client';
import { client } from './apollo';
import { ThemeProvider } from './context/ThemeContext';
import {
  SessionGate,
  SessionInitializer,
} from './components/common/SessionGate';
import { MainLayout } from './layouts/MainLayout';
import { Home } from './pages/Home';
import { Shop } from './pages/Shop';
import { Cart } from './pages/Cart';
import { ProductDetail } from './pages/ProductDetail';
import { Checkout } from './pages/Checkout';
import { Auth } from './pages/Auth';
import { CustomerPortal } from './pages/CustomerPortal';
import { NotFound } from './pages/NotFound';
import { Specials } from './pages/Specials';
import { News } from './pages/News';

const Showcase = import.meta.env.DEV
  ? React.lazy(() => import('./Showcase'))
  : null;
export default function App() {
  return (
    <ApolloProvider client={client}>
      <BrowserRouter>
        <MotionConfig reducedMotion="user">
          <ThemeProvider>
            <SessionInitializer />
            <Routes>
              <Route path="/" element={<MainLayout />}>
                {Showcase && (
                  <Route
                    path="design"
                    element={
                      <React.Suspense fallback={<p role="status">Loading…</p>}>
                        <Showcase />
                      </React.Suspense>
                    }
                  />
                )}
                <Route index element={<Home />} />
                <Route path="shop" element={<Shop />} />
                <Route path="cart" element={<Cart />} />
                <Route path="product/:id" element={<ProductDetail />} />
                <Route element={<SessionGate />}>
                  <Route path="checkout" element={<Checkout />} />
                  <Route path="portal" element={<CustomerPortal />} />
                </Route>
                <Route path="specials" element={<Specials />} />
                <Route path="news" element={<News />} />
              </Route>
              <Route element={<SessionGate guest />}>
                <Route path="/auth" element={<Auth />} />
              </Route>
              <Route element={<SessionGate admin />}>
                <Route
                  path="/admin"
                  element={
                    <main className="p-8">
                      <h1>Admin Dashboard</h1>
                      <p>Management operations are currently unavailable.</p>
                    </main>
                  }
                />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </ThemeProvider>
        </MotionConfig>
      </BrowserRouter>
    </ApolloProvider>
  );
}
