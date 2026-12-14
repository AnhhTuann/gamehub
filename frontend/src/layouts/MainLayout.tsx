import React, { useEffect } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { CartDrawer } from '../components/layout/CartDrawer';

export const MainLayout = () => {
  const { pathname } = useLocation();

  const navigation = useNavigationType();
  useEffect(() => {
    if (navigation !== 'POP') window.scrollTo(0, 0);
  }, [pathname, navigation]);

  return (
    <div className="min-h-screen flex flex-col bg-gamehub-bg">
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('content')?.focus();
        }}
      >
        Skip to content
      </a>
      <Navbar />
      <main
        id="content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[96rem] min-w-0 flex-1 flex flex-col"
      >
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
    </div>
  );
};
