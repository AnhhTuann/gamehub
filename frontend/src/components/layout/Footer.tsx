import { Link } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';
export function Footer() {
  return (
    <footer className="bg-theme-secondary border-t border-theme-primary">
      <div className="frame flex flex-wrap items-center justify-between gap-6 py-10">
        <Link to="/">
          <BrandLogo />
        </Link>
        <nav
          aria-label="Footer"
          className="flex flex-wrap gap-x-6 text-sm text-theme-secondary"
        >
          {Object.entries({
            shop: 'Game catalog',
            specials: 'Weekly specials',
            news: 'Store news',
            cart: 'View cart',
          }).map(([path, name]) => (
            <Link key={path} className="py-3 hover:underline" to={'/' + path}>
              {name}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
