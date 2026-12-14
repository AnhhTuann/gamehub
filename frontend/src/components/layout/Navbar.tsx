import { useState } from 'react';
import {
  ShoppingBag,
  Menu,
  X,
  User,
  Search,
  Sun,
  Moon,
  LogOut,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useCartStore } from '../../store/useCartStore';
import { useTheme } from '../../context/ThemeContext';
import { useAuthStore } from '../../store/useAuthStore';
import { signOut } from '../../services/session';
import { SearchModal } from './SearchModal';
import { BrandLogo } from '../common/BrandLogo';
import { Button, IconButton } from '../common/Button';
import { Dialog } from '../common/Dialog';

const links = [
  ['Catalog', '/shop'],
  ['Specials', '/specials'],
  ['News', '/news'],
];
export function Navbar() {
  const [overlay, setOverlay] = useState<'menu' | 'search' | null>(null);
  const close = () => setOverlay(null);
  const count = useCartStore(
    (s) => s.snapshot?.items.reduce((n, i) => n + i.quantity, 0) ?? 0,
  );
  const openCart = useCartStore((s) => s.openCart);
  const { toggleTheme, isDark } = useTheme();
  const { status, user } = useAuthStore();
  const signed = status === 'AUTHENTICATED';
  const account = signed ? '/portal' : '/auth';
  const navigation = links.map(([label, path]) => (
    <NavLink
      key={path}
      to={path}
      onClick={close}
      className="py-3 text-sm font-semibold text-theme-secondary hover:text-accent aria-[current=page]:text-accent aria-[current=page]:underline underline-offset-8 decoration-2"
    >
      {label}
    </NavLink>
  ));
  return (
    <>
      <header className="sticky top-0 z-[var(--z-nav)] bg-theme-elevated border-b border-theme-primary">
        <div className="frame flex h-[var(--header)] items-center gap-1 lg:gap-12">
          <IconButton
            aria-label="Open menu"
            aria-haspopup="dialog"
            className="lg:hidden"
            onClick={() => setOverlay('menu')}
          >
            <Menu size={20} />
          </IconButton>
          <Link className="flex" to="/">
            <BrandLogo />
          </Link>
          <nav aria-label="Primary" className="hidden lg:flex gap-8">
            {navigation}
          </nav>
          <div className="ml-auto flex items-center sm:gap-1">
            <IconButton
              aria-label="Search games"
              aria-haspopup="dialog"
              onClick={() => setOverlay('search')}
            >
              <Search size={20} />
            </IconButton>
            <IconButton
              aria-label="Toggle theme"
              aria-pressed={!isDark}
              onClick={toggleTheme}
            >
              {isDark ? <Sun size={20} /> : <Moon size={20} />}
            </IconButton>
            <Link
              to={account}
              aria-label={signed ? 'My account' : 'Sign in'}
              className="hidden sm:flex min-h-11 px-3 items-center gap-2 hover:text-accent text-sm font-semibold"
            >
              <User size={20} />
              <span className="max-w-32 truncate">
                {signed ? `Hi, ${user?.name}` : 'Sign in'}
              </span>
            </Link>
            {signed && (
              <IconButton
                className="hidden sm:flex"
                aria-label="Logout"
                onClick={() => void signOut()}
              >
                <LogOut size={18} />
              </IconButton>
            )}
            <IconButton
              variant="secondary"
              aria-label={`Cart, ${count} items`}
              aria-haspopup="dialog"
              className="relative"
              onClick={openCart}
            >
              <ShoppingBag size={20} />
              {count > 0 && (
                <span className="absolute -top-1 -right-1 rounded-full px-1 min-w-5 bg-accent text-btn-primary text-xs leading-5">
                  {count}
                </span>
              )}
            </IconButton>
          </div>
        </div>
      </header>
      <SearchModal isOpen={overlay === 'search'} onClose={close} />
      {overlay === 'menu' && (
        <Dialog title="Navigation" side="left" onClose={close}>
          <div className="p-6 flex justify-between items-center">
            <Link to="/" onClick={close}>
              <BrandLogo />
            </Link>
            <IconButton aria-label="Close menu" onClick={close}>
              <X />
            </IconButton>
          </div>
          <nav className="grid gap-2 px-6" aria-label="Mobile">
            {navigation}
            <Link
              className="py-3 border-t border-theme-primary"
              to={account}
              onClick={close}
            >
              {signed ? 'My account' : 'Sign in'}
            </Link>
            {signed && (
              <Button
                variant="outline"
                onClick={() => {
                  close();
                  void signOut();
                }}
              >
                Logout
              </Button>
            )}
          </nav>
        </Dialog>
      )}
    </>
  );
}
