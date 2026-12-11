import { useLayoutEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import MobileNavigation from './MobileNavigation';

const MainLayout = () => {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  return (
    <div className="main-layout min-h-dvh flex flex-col bg-slate-950">
      <Header />
      <main className="main-content flex-grow">
      
        <Outlet />
      </main>
      <Footer />
      <MobileNavigation />
    </div>
  );
};

export default MainLayout;
