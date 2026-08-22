import React, { useState } from 'react';
import { X, Spade, Mail, Lock, User, Sparkles, Shield, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const {
    loginWithEmail,
    signupWithEmail,
    loginWithGoogle,
    resetPassword,
    loginAsDemoStudent,
    loginAsDemoAdmin,
    isDemoMode,
  } = useAuth();
  const { t } = useLanguage();

  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const switchMode = (newMode: 'signin' | 'signup' | 'forgot') => {
    setMode(newMode);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (mode === 'forgot') {
      const trimmedEmail = email.trim();
      // Basic email format validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
        setErrorMsg('Please enter a valid email address.');
        return;
      }

      setLoading(true);
      try {
        await resetPassword(trimmedEmail);
        setSuccessMsg('If an account exists for this email, a password reset link has been sent.');
      } catch (err: any) {
        console.warn('Password reset error:', err);
        const code = err?.code || '';
        if (code === 'auth/invalid-email') {
          setErrorMsg('Please enter a valid email address.');
        } else if (code === 'auth/user-not-found') {
          // Neutral confirmation to prevent email enumeration
          setSuccessMsg('If an account exists for this email, a password reset link has been sent.');
        } else if (code === 'auth/too-many-requests') {
          setErrorMsg('Too many requests. Please wait a moment before trying again.');
        } else if (code === 'auth/network-request-failed') {
          setErrorMsg('Network error. Please check your internet connection and try again.');
        } else {
          setErrorMsg(err?.message || 'Failed to send password reset email. Please try again.');
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        await loginWithEmail(email, password);
        onClose();
      } else if (mode === 'signup') {
        await signupWithEmail(email, password, name);
        onClose();
      }
    } catch (err: any) {
      console.warn('Auth action fallback notice:', err);
      setErrorMsg(
        err?.message || (isDemoMode ? 'Authentication error. Try demo login below.' : 'Authentication failed. Please verify your credentials.')
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await loginWithGoogle();
      onClose();
    } catch (err: any) {
      console.warn('Google signin error:', err);
      if (isDemoMode) {
        // Fallback demo student only in development/preview mode
        loginAsDemoStudent();
        onClose();
      } else {
        setErrorMsg(err?.message || 'Failed to sign in with Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />

      {/* Card */}
      <div className="relative w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#161B22] p-6 sm:p-8 shadow-2xl z-10">
        <button
          onClick={onClose}
          className="absolute end-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Logo & Header */}
        <div className="text-center mb-6">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
            <Spade className="h-6 w-6 fill-emerald-400" />
          </div>
          <h3 className="text-xl font-bold text-white">
            {mode === 'signin'
              ? 'Sign in to Poker Academy'
              : mode === 'signup'
              ? 'Create Student Account'
              : 'Reset Password'}
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Access the 95-module poker curriculum and track your progress.
          </p>
        </div>

        {/* One-Click Instant Demo Profiles (Rendered ONLY when VITE_ENABLE_DEMO_MODE=true) */}
        {isDemoMode && (
          <div className="mb-6 rounded-xl border border-emerald-500/30 bg-[#0D1117] p-3.5 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-emerald-400 mb-2">
              <Sparkles className="h-4 w-4" /> Instant Demo Access (No password required)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  loginAsDemoStudent();
                  onClose();
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-900 hover:bg-emerald-400 transition-colors"
              >
                <User className="h-3.5 w-3.5" /> Student Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  loginAsDemoAdmin();
                  onClose();
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/30 transition-colors"
              >
                <Shield className="h-3.5 w-3.5" /> Admin Demo
              </button>
            </div>
          </div>
        )}


        {errorMsg && (
          <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="mb-4 rounded-lg border border-emerald-500/40 bg-emerald-950/60 p-3 text-xs text-emerald-300">
            {successMsg}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Your Name</label>
              <div className="relative">
                <User className="absolute start-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  required
                  placeholder="Daniel Negreanu"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#0D1117] py-2 ps-9 pe-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="absolute start-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="email"
                required
                placeholder="player@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0D1117] py-2 ps-9 pe-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-slate-300">Password</label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-[11px] text-emerald-400 hover:underline"
                  >
                    Forgot?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute start-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#0D1117] py-2 ps-9 pe-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-emerald-500 py-2.5 text-xs font-bold text-slate-900 hover:bg-emerald-400 disabled:opacity-50 transition-colors shadow-lg shadow-emerald-500/20"
          >
            {loading
              ? 'Processing...'
              : mode === 'signin'
              ? 'Sign In with Email'
              : mode === 'signup'
              ? 'Create Account'
              : 'Send Reset Link'}
          </button>
        </form>

        {/* Toggle Mode */}
        <div className="mt-5 text-center text-xs text-slate-400">
          {mode === 'signin' ? (
            <p>
              Don’t have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className="font-bold text-emerald-400 hover:underline"
              >
                Sign up free
              </button>
            </p>
          ) : mode === 'signup' ? (
            <p>
              Already registered?{' '}
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="font-bold text-emerald-400 hover:underline"
              >
                Sign in
              </button>
            </p>
          ) : (
            <p>
              Remember your password?{' '}
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="font-bold text-emerald-400 hover:underline"
              >
                Sign in
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
