import { Link } from 'react-router-dom';
import { Grid } from 'lucide-react';
import { HeroBanner } from '../components/home/HeroBanner';
import { BrowseGameHub } from '../components/home/BrowseGameHub';

const BROWSE_CATEGORIES = [
  { name: 'Action', image: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&q=80&w=800' },
  { name: 'RPG', image: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&q=80&w=800' },
  { name: 'Strategy', image: 'https://images.unsplash.com/photo-1518908336710-4e1cf821d3d1?auto=format&fit=crop&q=80&w=800' },
  { name: 'Indie', image: 'https://images.unsplash.com/photo-1552820728-8b83bb6b773f?auto=format&fit=crop&q=80&w=800' }
];

export const Home = () => {
  return (
    <div className="bg-gamehub-bg min-h-screen">
      
      {/* 1. Featured & Recommended */}
      <div className="max-w-7xl mx-auto px-4 md:px-6 pt-8">
        <h2 className="font-pixel text-lg md:text-xl text-gamehub-text tracking-wider mb-6">
          FEATURED & RECOMMENDED
        </h2>
      </div>
      <HeroBanner />

      <div className="max-w-7xl mx-auto px-4 md:px-6 py-8">
        <Link className="underline" to="/specials">Browse external deals</Link>
      </div>

      {/* 3. Browse by Category */}
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-8">
        <div className="flex items-center gap-3 mb-8">
          <Grid className="w-6 h-6 text-orange-500" />
          <h2 className="font-pixel text-lg text-gamehub-text tracking-wider">BROWSE BY CATEGORY</h2>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {BROWSE_CATEGORIES.map(cat => (
            <Link 
              to="/shop" 
              key={cat.name}
              className="relative aspect-video rounded-lg overflow-hidden group cursor-pointer border-2 border-gamehub-border hover:border-gamehub-purple transition-all"
            >
              <img src={cat.image} alt={cat.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 opacity-60 group-hover:opacity-100" />
              <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-t from-black/80 to-transparent">
                <span className="font-pixel text-sm md:text-base text-white tracking-widest drop-shadow-[2px_2px_0_rgba(0,0,0,1)]">
                  {cat.name.toUpperCase()}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* 4. Browse Gamehub */}
      <BrowseGameHub />
    </div>
  );
};
