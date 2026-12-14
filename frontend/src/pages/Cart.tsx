import { cartCurrencyNotice, formatMoney } from '../services/money';
import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Trash2, Minus, Plus, ShoppingBag } from 'lucide-react';
import { useCartStore } from '../store/useCartStore';
import { useAuthStore } from '../store/useAuthStore';

export const Cart = () => {
  const { snapshot, updateQuantity, removeFromCart, busy, error, load } = useCartStore();
  const status = useAuthStore(state => state.status);
  const cart = snapshot?.items ?? [];
  const cartTotal = formatMoney(snapshot?.totalMoney);
  const cartCount = cart.length;

  if (busy && !snapshot) return <p role="status" className="p-8">Loading cart…</p>;
  if (error && !snapshot) return <div className="p-8">
    <p role="alert">{error}</p>
    <button onClick={() => void load()}>Try again</button>
  </div>;

  if (cartCount === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-24 text-center">
        <div className="w-24 h-24 rounded-panel bg-gamehub-surface rounded-full flex items-center justify-center mb-8">
          <ShoppingBag className="w-10 h-10 text-gamehub-muted" />
        </div>
        <h2 className="text-3xl font-bold mb-4">Your Cart is Empty</h2>
        <p className="text-gamehub-muted mb-8 text-lg max-w-md">
          Looks like you haven't added any items to your cart yet. Discover our latest collection.
        </p>
        {status !== 'AUTHENTICATED' && <Link to="/auth" state={{ from: '/cart' }} className="mb-4 underline">{status === 'EXPIRED' ? 'Session expired. Sign in again' : 'Sign in to access your cart'}</Link>}
        <Link
          to="/shop"
          className="px-8 py-4 bg-accent text-btn-primary rounded-control font-semibold tracking-wide uppercase text-sm bg-accent-hover transition-colors duration-300"
        >
          Explore Shop
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto w-full px-6 py-12 flex-1">
      <h1 className="text-4xl font-bold mb-12">Your Cart</h1>
      {error && <p role="alert" className="mb-4">{error} <button onClick={() => void load()}>Reload cart</button></p>}
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        {/* Cart Items */}
        <div className="lg:col-span-2 flex flex-col gap-8">
          {cart.map((item) => (
            <motion.div 
              layout
              key={item.id} 
              className="flex flex-col sm:flex-row gap-6 p-4 rounded-panel bg-gamehub-surface border border-theme-primary/50"
            >
              <div className="w-24 h-32 shrink-0 bg-theme-secondary relative">
                <img 
                  src="/logo.png"
                  alt={item.game.title}
                  className="w-full h-full object-cover"
                />
              </div>
              
              <div className="flex flex-col flex-grow min-w-0 wrap-anywhere py-2">
                <div className="flex flex-wrap justify-between items-start gap-4">
                  <h3 className="text-lg font-medium leading-snug text-balance">
                    {item.game.title}{item.sku && ` · ${item.sku.edition.name ?? 'Edition unverified'} · ${item.sku.platform?.name ?? 'Platform unverified'} · ${item.sku.store?.name ?? 'Store unverified'}`}
                  </h3>
                  <span className="font-medium tracking-wider shrink-0">
                    {formatMoney(item.lineMoney)}
                  </span>
                </div>
                
                <span className="text-gamehub-muted text-sm mt-1">{formatMoney(item.unitMoney)} per unit</span>
                {item.quantity > item.maxQuantity && <p className="text-gamehub-danger">Requested quantity is out of stock.</p>}
                
                <div className="mt-auto flex items-center justify-between">
                  <div className="flex items-center border border-gamehub-border bg-gamehub-bg">
                    <button 
                      aria-label={`Decrease quantity for ${item.game.title}`}
                      disabled={busy || item.quantity <= 1}
                      onClick={() => void updateQuantity(item.id, item.quantity - 1)}
                      className="p-3 text-gamehub-muted hover:text-gamehub-text transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-8 text-center text-sm font-medium">
                      {item.quantity}
                    </span>
                    <button 
                      aria-label={`Increase quantity for ${item.game.title}`}
                      disabled={busy || item.quantity >= Math.min(10, item.maxQuantity)}
                      onClick={() => void updateQuantity(item.id, item.quantity + 1)}
                      className="p-3 text-gamehub-muted hover:text-gamehub-text transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <button 
                    disabled={busy}
                    aria-label={`Remove ${item.game.title}`} onClick={() => void removeFromCart(item.id)}
                    className="text-gamehub-muted hover:text-gamehub-danger transition-colors flex items-center gap-2 text-sm"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span className="hidden sm:inline">Remove</span>
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
        
        {/* Order Summary */}
        <div className="lg:col-span-1">
          <div className="rounded-panel bg-gamehub-surface border border-theme-primary/50 p-8 sticky top-28">
            <h3 className="text-2xl font-bold mb-6">Order Summary</h3>
            
            <div className="flex flex-col gap-4 text-sm mb-6 border-b border-theme-primary pb-6">
              <div className="flex justify-between">
                <span className="text-gamehub-muted">Subtotal</span>
                <span>{cartTotal}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gamehub-muted">Shipping</span>
                <span>Digital delivery</span>
              </div>
            </div>
            
            <div className="flex justify-between items-end mb-8">
              <span className="text-xl">Total</span>
              <span className="text-2xl font-bold tracking-wider">{cartTotal}</span>
            </div>
            
            {snapshot?.checkoutIssue ? <p role="alert">{cartCurrencyNotice(snapshot.checkoutIssue)}</p> : <Link to="/checkout" className="w-full block text-center py-4 bg-accent text-btn-primary rounded-control font-semibold tracking-wide uppercase text-sm bg-accent-hover transition-colors duration-300">
                Proceed to Checkout
            </Link>}
          </div>
        </div>
      </div>
    </div>
  );
};
