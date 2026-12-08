import { cartCurrencyNotice, formatMoney } from '../../services/money';
import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Trash2, ArrowRight } from 'lucide-react';
import { useCartStore } from '../../store/useCartStore';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';

export const CartDrawer = () => {
  const { snapshot, busy, error, load, isDrawerOpen, closeCart, removeFromCart } = useCartStore();
  const cart = snapshot?.items ?? [];
  const status = useAuthStore(state => state.status);

  useEffect(() => {
    if (isDrawerOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [isDrawerOpen]);

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <>
          {/* Dark blurred overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCart}
            className="fixed inset-0 z-40 bg-gamehub-bg/80 backdrop-blur-sm cursor-pointer"
          />

          {/* Drawer panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.3, ease: 'easeInOut' }}
            className="fixed top-0 right-0 bottom-0 h-full w-full max-w-md bg-gamehub-surface border-l-2 border-gamehub-purple/50 z-50 flex flex-col shadow-[-10px_0_30px_rgba(0,0,0,0.15)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-gamehub-purple/30 relative">
              <h2 className="font-pixel text-lg text-gamehub-purple tracking-wider uppercase">
                YOUR CART
              </h2>
              <button
                aria-label="Close cart"
                onClick={closeCart}
                className="p-2 text-gamehub-muted hover:text-red-500 hover:bg-red-500/10 rounded-md transition-all duration-200"
              >
                <X className="w-6 h-6" />
              </button>
              {/* Glowing bottom border indicator */}
              <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-gamehub-purple/50 to-transparent shadow-[0_1px_10px_var(--color-gamehub-purple)]" />
            </div>

            {/* Scrollable list */}
            <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4 custom-scrollbar">
              {error && <p role="alert">{error} <button onClick={() => void load()}>Reload cart</button></p>}
              {busy && !snapshot ? <p role="status">Loading cart…</p> : cart.length === 0 ? (
                <div className="flex-grow flex flex-col items-center justify-center text-center py-12">
                  {/* Glowing SVG Space Invader */}
                  <svg viewBox="0 0 11 8" className="w-16 h-16 text-gamehub-purple animate-bounce fill-current mb-6 drop-shadow-lg">
                    <path d="M3 0h1v1H3zm5 0h1v1H8zM4 1h3v1H4zm-2 1h7v1H2zm-2 1h11v1H0zm0 1h2v1H0zm3 0h5v1H3zm6 0h2v1H9zm-9 1h1v1H0zm2 0h1v1H2zm5 0h1v1H7zm3 0h1v1H10zm2 1h2v1H2zm5 0h2v1H7z" />
                  </svg>
                  <p className="font-pixel text-xs text-gamehub-purple tracking-widest mb-2 uppercase">CART IS EMPTY</p>
                  {status !== 'AUTHENTICATED' && <Link onClick={closeCart} to="/auth" state={{ from: '/cart' }}>Sign in to access your cart</Link>}
                  <button
                    onClick={closeCart}
                    className="mt-6 text-sm font-bold text-gamehub-purple hover:opacity-80 transition-opacity flex items-center gap-2"
                  >
                    GO EXPLORE <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                cart.map((item) => (
                  <motion.div
                    layout
                    key={item.id}
                    className="flex gap-4 p-2.5 rounded-lg border border-transparent hover:border-gamehub-border/50 hover:bg-gamehub-bg/30 transition-all duration-200"
                  >
                    {/* Cover image */}
                    <div className="w-16 h-20 shrink-0 bg-gamehub-bg/40 overflow-hidden rounded border border-gamehub-border/40">
                      <img
                        src={item.game.image || 'https://images.unsplash.com/photo-1552820728-8b83bb6b773f?w=800&q=80'}
                        alt={item.game.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    {/* Game Details */}
                    <div className="flex flex-col flex-grow min-w-0 justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-gamehub-text leading-snug line-clamp-2">
                          {item.game.title}{item.sku && ` · ${item.sku.edition.name ?? 'Edition unverified'} · ${item.sku.platform?.name ?? 'Platform unverified'} · ${item.sku.store?.name ?? 'Store unverified'}`}
                        </h3>
                        <span className="text-[10px] font-bold text-gamehub-purple tracking-wider uppercase">Quantity {item.quantity}</span>
                      </div>
                      
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-sm font-bold text-gamehub-green">
                          {formatMoney(item.lineMoney)}
                        </span>
                        <button
                          disabled={busy}
                          onClick={() => void removeFromCart(item.id)}
                          className="p-1.5 text-gamehub-muted hover:text-red-500 hover:bg-red-500/10 rounded transition-all duration-200"
                          title="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </div>

            {/* Footer */}
            {cart.length > 0 && (
              <div className="p-6 border-t border-gamehub-purple/30 bg-gamehub-surface relative shrink-0">
                <div className="flex justify-between items-center mb-4">
                  <span className="font-pixel text-xs text-gamehub-text tracking-widest uppercase">SUBTOTAL</span>
                  <span className="text-xl font-bold text-gamehub-green drop-shadow-sm">
                    {formatMoney(snapshot?.totalMoney)}
                  </span>
                </div>

                {snapshot?.checkoutIssue ? <p role="alert">{cartCurrencyNotice(snapshot.checkoutIssue)}</p> : <Link
                  to="/checkout" onClick={closeCart}
                  className="w-full block py-3.5 text-sm font-bold font-sans bg-gamehub-purple text-white tracking-widest uppercase rounded hover:-translate-y-0.5 hover:opacity-80 active:translate-y-0 transition-all duration-200 flex items-center justify-center gap-2 shadow-lg"
                >
                  PROCEED TO CHECKOUT
                  <ArrowRight className="w-4 h-4" />
                </Link>}
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
