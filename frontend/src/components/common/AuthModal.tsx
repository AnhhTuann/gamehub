import React, { useState } from 'react';
import { Dialog } from './Dialog';
import { X, Gamepad2 } from 'lucide-react';
import { authenticate } from '../../services/session';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

import { Input } from './Input';
import { Button } from './Button';
export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const [pending, setPending] = useState(false);
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setError('');
    setPending(true);
    try {
      await authenticate(isLogin ? 'login' : 'register', {
        email,
        password,
        ...(isLogin ? {} : { name }),
      });
      setPassword('');
      onSuccess();
      onClose();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'Unable to sign in',
      );
    } finally {
      setPending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Dialog
      title={isLogin ? 'Login' : 'Register'}
      onClose={onClose}
      dismissible={!pending}
    >
      <button
        aria-label="Close authentication"
        disabled={pending}
        onClick={onClose}
        className="absolute top-4 right-4 grid place-items-center size-11 text-theme-muted hover:text-gamehub-danger transition-colors"
      >
        <X className="w-6 h-6" />
      </button>

      <div className="flex justify-center mb-6">
        <div className="w-16 h-16 bg-gamehub-bg border-2 border-gamehub-purple rounded-full flex items-center justify-center">
          <Gamepad2 className="w-8 h-8 text-gamehub-purple" />
        </div>
      </div>

      <h2 className="text-center text-xl md:text-2xl text-gamehub-purple mb-2 tracking-wide leading-relaxed">
        {isLogin ? 'PLAYER 1 LOGIN' : 'NEW PLAYER REGISTRATION'}
      </h2>
      <p className="text-gamehub-text text-center mb-8 text-sm">
        {isLogin
          ? 'Enter your credentials to continue.'
          : 'Create your profile to join.'}
      </p>

      {error && (
        <div
          role="alert"
          className="bg-transparent border border-gamehub-danger text-gamehub-danger px-4 py-2 rounded mb-4 text-sm text-center"
        >
          {error}
        </div>
      )}

      <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
        {!isLogin && (
          <Input
            label="Username"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="RetroGamer99"
            required
          />
        )}
        <Input
          label="Email Address"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="player1@example.com"
          required
        />
        <Input
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          required
        />

        <Button type="submit" loading={pending} size="lg">
          {isLogin ? 'PRESS START (LOGIN)' : 'JOIN GAME'}
        </Button>
      </form>

      <div className="text-center mt-6 text-gamehub-text text-sm">
        {isLogin ? "Don't have an account? " : 'Already have an account? '}
        <button
          disabled={pending}
          onClick={() => {
            setError('');
            setIsLogin(!isLogin);
          }}
          className="text-gamehub-purple hover:text-gamehub-purple hover:underline underline-offset-4 tracking-wide font-bold ml-1 transition-colors"
        >
          {isLogin ? 'Sign up' : 'Sign in'}
        </button>
      </div>
    </Dialog>
  );
};
