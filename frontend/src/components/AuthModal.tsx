import React, { useState } from 'react';
import { Lock, ShieldCheck, X, Loader2, LogOut, UserCheck } from 'lucide-react';
import type { AuthStatus } from '../types';
import { api } from '../api';

interface AuthModalProps {
  open: boolean;
  authStatus: AuthStatus;
  onClose: () => void;
  onAuthChanged: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  authStatus,
  onClose,
  onAuthChanged,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const isSetup = !authStatus.admin_configured;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (isSetup) {
        await api.authSetup(username, password);
      } else {
        await api.authLogin(username, password);
      }
      setPassword('');
      onAuthChanged();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      await api.authLogout();
      onAuthChanged();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-md surface-card rounded-2xl p-6 border border-[#2a3344] shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              {authStatus.authenticated ? (
                <UserCheck className="w-4 h-4 text-emerald-400" />
              ) : (
                <Lock className="w-4 h-4 text-emerald-400" />
              )}
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                {authStatus.authenticated
                  ? 'Brand Manager Session'
                  : isSetup
                  ? 'Create Brand Manager Account'
                  : 'Brand Manager Sign In'}
              </h2>
              <p className="text-[11px] text-[#9ca3af]">
                {authStatus.authenticated
                  ? `Signed in as ${authStatus.username}`
                  : isSetup
                  ? 'First-time setup: create the admin account that protects creator imports and model retraining.'
                  : 'Sign in to import creators, update pricing, or retrain the ML model.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9ca3af] hover:text-white hover:bg-[#181d28]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {authStatus.authenticated ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-xs text-emerald-300">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Your session is active. Protected creator & model actions are unlocked.</span>
            </div>
            <button
              onClick={handleLogout}
              disabled={loading}
              className="w-full py-2.5 rounded-xl text-xs btn-secondary inline-flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1.5">Username</label>
              <input
                type="text"
                required
                minLength={3}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. brand_manager"
                autoComplete="username"
                className="w-full input-dark rounded-xl px-3.5 py-2.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1.5">Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSetup ? 'Minimum 8 characters' : 'Enter your password'}
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                className="w-full input-dark rounded-xl px-3.5 py-2.5 text-xs"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl text-xs btn-primary inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSetup ? 'Create Account & Sign In' : 'Sign In'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
