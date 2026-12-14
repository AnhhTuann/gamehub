import {Dialog} from '../components/common/Dialog'
import {IconButton} from '../components/common/Button'
import { formatMoney, type Money } from '../services/money';
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LayoutDashboard, Package, Heart, MapPin, Settings, Menu, X, LogOut } from 'lucide-react';
import { useMutation, useQuery } from '@apollo/client';
import { expireSession, isUnauthenticated, signOut } from '../services/session';
import { CANCEL_ORDER, MY_ORDERS } from '../graphql/mutations';
import { useAuthStore } from '../store/useAuthStore';
import { commerceError, type OrderSummary } from '../store/useCartStore';

interface PortalOrder extends OrderSummary {
  createdAt: string;
  itemCount: number;
  items: { id: string; quantity: number; unitMoney: Money; purchaseSnapshot: { gameTitle: string; edition: string; platform: string; store: string } | null; game: { title: string; image?: string } }[];
}

export const CustomerPortal = () => {
  const [activeTab, setActiveTab] = useState('Order History & Tracking');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [after, setAfter] = useState<string>();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const TABS = [
    { id: 'Dashboard', icon: LayoutDashboard },
    { id: 'Orders', label: 'Order History & Tracking', icon: Package },
    { id: 'Wishlist', icon: Heart },
    { id: 'Address Book', icon: MapPin },
    { id: 'Settings', icon: Settings },
  ];

  const accountId = useAuthStore(state => state.user?.id);
  const context = { headers: { 'X-GameHub-Account': accountId }, queryDeduplication: false };
  const { data, loading, error, refetch } = useQuery<{ orderHistory: { items: PortalOrder[]; nextCursor: string | null } }>(MY_ORDERS, {
    fetchPolicy: 'no-cache',
    variables: { after },
    context,
    onError: error => {
      if (useAuthStore.getState().user?.id === accountId && isUnauthenticated(error)) expireSession();
    },
  });
  const [cancel, { loading: cancelling }] = useMutation(CANCEL_ORDER);
  const [cancelError, setCancelError] = useState<string>();
  const orders = data?.orderHistory.items ?? [];
  const nextCursor = data?.orderHistory.nextCursor;

  async function cancelOrder(id: string) {
    setCancelError(undefined);
    try {
      await cancel({ variables: { id }, fetchPolicy: 'no-cache', context });
      if (useAuthStore.getState().user?.id === accountId) await refetch();
    } catch (error) {
      if (useAuthStore.getState().user?.id !== accountId) return;
      if (isUnauthenticated(error)) expireSession();
      else setCancelError(commerceError(error));
    }
  }

  const renderOrders = () => {
    if (loading) return <div className="text-gamehub-text text-center py-20 font-semibold">LOADING ORDERS...</div>;
    if (error) return <p role="alert" className="text-center py-20">
      {error.graphQLErrors.some(item => item.extensions.code === 'FORBIDDEN')
        ? 'You don’t have access to these orders.'
        : 'Unable to load your orders.'}
    </p>;
    if (orders.length === 0) return <div className="text-gamehub-text text-center py-20 font-semibold ">NO ORDERS FOUND
      {after && <button className="block mx-auto mt-4" onClick={() => setAfter(undefined)}>First orders page</button>}
    </div>;

    return (
    <div className="flex flex-col gap-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-lg md:text-xl text-[var(--text-primary)] tracking-wider">
          ORDER DETAILS
        </h2>
      </div>

      <div className="flex gap-5">
        {after && <button onClick={() => setAfter(undefined)}>First orders page</button>}
        {nextCursor && <button onClick={() => setAfter(nextCursor)}>Next orders page</button>}
      </div>
      {cancelError && <p role="alert">{cancelError}</p>}
      {orders.map((order) => (
      <div key={order.id} className="rounded-panel bg-gamehub-surface border border-theme-primary overflow-hidden hover:border-gamehub-border transition-colors duration-300">
        {/* Header */}
        <div className="p-6 md:p-8 border-b border-theme-primary/80 rounded-panel bg-gamehub-surface/50 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-6 md:gap-12 text-sm">
            <div className="flex flex-col gap-1">
              <span className="text-gamehub-muted font-medium uppercase tracking-wider text-xs">Order ID</span>
              <span className="text-gamehub-text font-mono text-base font-bold break-all">{order.id}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-gamehub-muted font-medium uppercase tracking-wider text-xs">Date Placed</span>
              <span className="text-theme-secondary font-medium">{new Date(/^\d+$/.test(order.createdAt) ? Number(order.createdAt) : order.createdAt).toLocaleString()}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-gamehub-muted font-medium uppercase tracking-wider text-xs">Total Amount</span>
              <span className="text-gamehub-text font-bold tracking-wider">{formatMoney(order.totalMoney)}</span>
            </div>
          </div>
          {order.status === 'PENDING_PAYMENT' && <button
            onClick={() => void cancelOrder(order.id)} disabled={cancelling}
            className="bg-[var(--accent)] text-btn-primary font-bold px-5 py-2 disabled:opacity-50">
            Cancel order
          </button>}
        </div>

        {/* Product details and reservation status */}
        <div className="p-6 md:p-8 flex flex-col xl:flex-row gap-8 xl:gap-12 relative rounded-panel bg-gamehub-surface/10">
          <div className="flex-1 flex flex-col gap-6">
            {order.itemCount > order.items.length && <p>Showing {order.items.length} of {order.itemCount} legacy order lines.</p>}
            {order.items.map((item) => (
              <div key={item.id} className="flex flex-col sm:flex-row gap-6">
                <div className="w-24 sm:w-32 shrink-0 aspect-video bg-theme-secondary border border-theme-primary block overflow-hidden group">
                  <img src="/logo.png" alt={item.purchaseSnapshot?.gameTitle ?? item.game.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                </div>
                <div className="flex flex-col justify-center gap-2">
                  <span className="font-sans text-[var(--neon-pink)] text-lg font-bold leading-relaxed max-w-md">
                    {item.purchaseSnapshot?.gameTitle ?? item.game.title}
                  </span>
                  <div className="flex flex-col gap-1.5 mt-2">
                    {item.purchaseSnapshot && <span>{item.purchaseSnapshot.edition} · {item.purchaseSnapshot.platform} · {item.purchaseSnapshot.store}</span>}
                    <span className="text-theme-secondary">Quantity {item.quantity} · {formatMoney(item.unitMoney)} per unit</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          
          <div className="w-full xl:w-96 border border-[var(--border-primary)] p-6 rounded-md h-fit">
            <p className="font-bold">{order.status}</p>
            {order.status === 'PENDING_PAYMENT' && order.reservationExpiresAt &&
              <p>Reservation expires {new Date(order.reservationExpiresAt).toLocaleString()}.</p>}
            <p>Payments and license delivery are currently unavailable.</p>
          </div>
        </div>
      </div>
      ))}
    </div>
  )};

  const navigation=<>
          <div className="flex flex-col gap-1 w-full">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === (tab.label || tab.id);
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.label || tab.id);
                    setIsMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-4 px-5 py-4 font-medium transition-all duration-300 w-full text-left rounded-r-lg md:rounded-lg
                    ${isActive 
                      ? 'bg-[var(--accent-subtle)] border-l-4 border-[var(--accent)] text-[var(--accent)] shadow-[4px_4px_0_0_var(--card-shadow)]' 
                      : 'border-l-4 border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:border-[var(--border-primary)] hover:text-[var(--neon-pink)]'}
                  `}
                >
                  <Icon className={`w-5 h-5 ${isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] group-hover:text-[var(--neon-pink)]'}`} />
                  <span className="text-xs uppercase tracking-widest font-bold">{tab.id}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-auto md:mt-12 w-full">
             <button onClick={() => void signOut()} className="flex items-center gap-4 px-5 py-4 w-full text-left text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--bg-card)] rounded-lg transition-colors uppercase tracking-widest text-xs font-bold group">
               <LogOut className="w-5 h-5 group-hover:text-[var(--danger)]" />
               Sign Out
             </button>
            <button onClick={() => void signOut(true)} className="px-5 py-4 text-xs font-bold uppercase">
              Sign out everywhere
            </button>
          </div>
  </>
  return (
    <div className="bg-[var(--bg-primary)] flex flex-col font-sans w-full max-w-[100vw] overflow-x-hidden min-h-[80vh]">

      {/* Mobile Sidebar Toggle Header */}
      <div className="md:hidden flex items-center justify-between p-6 border-b border-[var(--border-primary)] bg-[var(--bg-primary)] sticky top-0 z-30">
        <h2 className="font-semibold text-sm font-bold text-[var(--accent)] tracking-wider">PLAYER DASHBOARD</h2>
        <button aria-label="Portal menu" aria-expanded={isMobileMenuOpen} className="text-gamehub-muted hover:text-gamehub-text transition-colors" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
          {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      <div className="max-w-7xl mx-auto w-full px-0 md:px-6 py-0 md:py-16 flex flex-col md:flex-row items-start gap-12 relative flex-1">

<aside className="hidden md:flex flex-col gap-2 sticky top-24 w-64 shrink-0">{navigation}</aside>
        {isMobileMenuOpen&&<Dialog title="Portal navigation" side="left" onClose={()=>setIsMobileMenuOpen(false)}>
        <div className="p-4"><IconButton aria-label="Close portal menu" onClick={()=>setIsMobileMenuOpen(false)}><X/></IconButton>{navigation}</div></Dialog>}

        {/* Main Content Area */}
        <div className="flex-1 w-full px-6 py-10 md:p-0 min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="w-full"
            >
              {activeTab === 'Order History & Tracking' && renderOrders()}
              {activeTab === 'Wishlist' && <p>Wishlist is currently unavailable.</p>}
              {activeTab !== 'Order History & Tracking' && activeTab !== 'Wishlist' && (
                <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] p-12 text-center flex flex-col items-center justify-center min-h-[400px] rounded-lg relative overflow-hidden" style={{ boxShadow: '4px 4px 0 0 var(--card-shadow)' }}>
                  {/* Subtle scanline overlay */}
                  <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(0,0,0,0.02)_2px,rgba(0,0,0,0.02)_4px)] pointer-events-none opacity-50" />
                  
                  {/* Pixel art placeholder avatar */}
                  <div className="w-20 h-20 mb-8 bg-[var(--bg-tertiary)] border-2 border-[var(--accent)] flex items-center justify-center rounded-md relative z-10" style={{ boxShadow: '0 0 20px rgba(189, 147, 249, 0.2)' }}>
                    <span className="text-5xl opacity-90 animate-pulse">👾</span>
                  </div>
                  
                  <h3 className="font-semibold text-lg md:text-xl text-[var(--accent)] mb-4 tracking-wider uppercase relative z-10">
                    Currently unavailable
                  </h3>
                  <p className="text-[var(--text-secondary)] max-w-md text-sm leading-relaxed relative z-10 font-medium">
                    You can view and manage reservations in Orders.
                  </p>
                  
                  <div className="mt-8 flex gap-3 relative z-10">
                    <div className="w-2.5 h-2.5 bg-[var(--accent)] rounded-full animate-bounce" />
                    <div className="w-2.5 h-2.5 bg-[var(--neon-pink)] rounded-full animate-bounce" style={{ animationDelay: '0.15s' }} />
                    <div className="w-2.5 h-2.5 bg-[var(--neon-yellow)] rounded-full animate-bounce" style={{ animationDelay: '0.3s' }} />
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

      </div>
    </div>
  );
};
