import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, Gamepad2 } from 'lucide-react';
import { authenticate } from '../services/session';

const Input = ({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <div className="flex flex-col gap-2 w-full">
    <label className="text-xs font-bold text-gamehub-text tracking-widest uppercase">{label}</label>
    <input aria-label={label}
      className="w-full bg-gamehub-surface border border-gamehub-border text-gamehub-text px-4 py-3 rounded focus:border-gamehub-purple focus:ring-1 focus:ring-gamehub-purple focus:outline-none transition-all duration-300 font-sans"
      {...props}
    />
  </div>
);

export const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleSignIn = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    setError('');
    setPending(true);
    try {
      await authenticate(isLogin ? 'login' : 'register', {
        email: String(data.get('email')),
        password: String(data.get('password')),
        ...(isLogin ? {} : { name: String(data.get('name')) }),
      });
      navigate(location.state?.from ?? '/portal', { replace: true });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to sign in');
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gamehub-bg flex items-center justify-center p-4 relative overflow-hidden font-sans">
      
      {/* Retro background effects */}
      <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(0,0,0,0.05)_2px,rgba(0,0,0,0.05)_4px)] pointer-events-none" />
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-gamehub-purple rounded-full mix-blend-screen filter blur-[150px] opacity-20 animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-pink-500 rounded-full mix-blend-screen filter blur-[150px] opacity-10 animate-pulse" style={{ animationDelay: '2s' }} />

      <Link to="/" className="absolute top-8 left-8 text-gamehub-muted hover:text-gamehub-purple hover:opacity-80 transition-colors flex items-center gap-2 text-sm font-bold uppercase tracking-widest z-20">
        <ArrowLeft className="w-4 h-4" />
        Back to Store
      </Link>

      <div className="w-full max-w-md relative z-10">
        {/* Glow behind container */}
        <div className="absolute inset-0 bg-gamehub-purple blur-xl opacity-20 rounded-lg"></div>

        <motion.div 
          className="bg-gamehub-surface/90 backdrop-blur-md border-2 border-gamehub-purple p-8 sm:p-10 rounded-lg relative overflow-hidden shadow-xl"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
        >
          <div className="flex justify-center mb-6">
            <div className="w-16 h-16 bg-gamehub-bg border-2 border-gamehub-purple rounded-full flex items-center justify-center shadow-md">
              <Gamepad2 className="w-8 h-8 text-gamehub-purple animate-pulse" />
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={isLogin ? 'login' : 'register'}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col"
            >
              <h1 className="font-pixel text-center text-xl md:text-2xl text-gamehub-purple mb-2 tracking-wide leading-relaxed">
                {isLogin ? 'PLAYER 1 LOGIN' : 'NEW PLAYER REGISTRATION'}
              </h1>
              <p className="text-gamehub-text text-center mb-8 text-sm opacity-80">
                {isLogin 
                  ? 'Enter your credentials to continue your adventure.' 
                  : 'Create your profile to join the game.'}
              </p>

              <form className="flex flex-col gap-5" onSubmit={handleSignIn}>
                {error && <p role="alert">{error}</p>}
                {!isLogin && <Input label="Display name" name="name" maxLength={120} required />}
                <Input label="Email Address" name="email" type="email" autoComplete="email" required />
                <Input label="Password" name="password" type="password" autoComplete={isLogin ? 'current-password' : 'new-password'} required />

                <button 
                   type="submit" disabled={pending}
                   className="w-full py-4 mt-4 bg-gamehub-purple text-white font-pixel text-[10px] tracking-widest uppercase rounded hover:opacity-80 hover:-translate-y-1 transition-all duration-300"
                   style={{ boxShadow: '4px 4px 0 0 rgba(0,0,0,0.5)' }}
                >
                  {isLogin ? 'PRESS START (LOGIN)' : 'JOIN GAME'}
                </button>
              </form>

              <div className="text-center mt-8 text-gamehub-text text-sm opacity-80">
                {isLogin ? "Don't have an account? " : "Already have an account? "}
                <button 
                  disabled={pending} onClick={() => { setError(''); setIsLogin(!isLogin); }}
                  className="text-gamehub-purple hover:opacity-80 hover:underline underline-offset-4 tracking-wide font-bold ml-1 transition-all"
                >
                  {isLogin ? 'Sign up' : 'Sign in'}
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
};
