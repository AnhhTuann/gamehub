import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { Button } from '../common/Button';
import { Horizon } from '../common/Artwork';
import { SearchModal } from '../layout/SearchModal';

export function HeroBanner() {
  const [open, setOpen] = useState(false);
  return (
    <section className="grid md:grid-cols-2 bg-theme-card rounded-dialog overflow-hidden">
      <div className="self-center p-6 sm:p-10 xl:p-16">
        <p className="font-pixel text-xs text-accent mb-6">GAMEHUB</p>
        <h1 className="text-display leading-[1.08] tracking-tight">
          Discover your next <span className="text-accent">adventure.</span>
        </h1>
        <p className="my-6 text-theme-secondary max-w-md">
          Explore games by genre, platform and store. Compare editions before
          you choose.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            className="action bg-btn-primary text-btn-primary bg-btn-primary-hover px-5 min-h-12"
            to="/shop"
          >
            Browse catalog <ArrowRight size={18} />
          </Link>
          <Button
            variant="outline"
            leading={<Search size={18} />}
            aria-haspopup="dialog"
            onClick={() => setOpen(true)}
          >
            Search titles
          </Button>
        </div>
      </div>
      <div className="aspect-video md:aspect-auto md:relative">
        <div className="h-full md:absolute md:inset-0">
          <Horizon seed={13} />
        </div>
      </div>
      <SearchModal isOpen={open} onClose={() => setOpen(false)} />
    </section>
  );
}
