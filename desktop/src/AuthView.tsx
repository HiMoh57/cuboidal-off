import React, { useState, useEffect } from 'react';
import { AlertCircle, CheckCircle } from 'lucide-react';
import { supabase } from './lib/supabase';
import { trackEvent, trackPageView, posthog, Sentry } from './lib/telemetry';
import logoImg from './assets/logo.png';
import authBannerFallback from './assets/auth_banner.webp';

const REMOTE_AUTH_BANNER = 'https://vugowambqcrfqevnoyhl.supabase.co/storage/v1/object/public/app-assets/banners/auth_banner.webp';

interface AuthViewProps {
  onSuccess: (user: any) => void;
}

export default function AuthView({ onSuccess }: AuthViewProps) {
  const [authBannerSrc, setAuthBannerSrc] = useState(REMOTE_AUTH_BANNER);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    trackPageView(isSignUp ? 'Sign Up' : 'Sign In', isSignUp ? '/auth/signup' : '/auth/signin');
  }, [isSignUp]);

  // Deep Link listener for Google OAuth callback (cuboidal://auth/callback)
  useEffect(() => {
    const handleOAuthUrl = async (rawUrl: string) => {
      if (!rawUrl || !rawUrl.includes('cuboidal://')) return;
      console.log('[Cuboidal AuthView] Processing OAuth deep link:', rawUrl);
      setLoading(true);
      setErrorMessage(null);

      try {
        const searchParams = new URLSearchParams();
        try {
          const urlObj = new URL(rawUrl);
          const qParams = new URLSearchParams(urlObj.search);
          qParams.forEach((v, k) => searchParams.set(k, v));
          if (urlObj.hash) {
            const hClean = urlObj.hash.startsWith('#') ? urlObj.hash.slice(1) : urlObj.hash;
            const hParams = new URLSearchParams(hClean);
            hParams.forEach((v, k) => searchParams.set(k, v));
          }
        } catch (e) {
          const splitHash = rawUrl.split('#')[1] || '';
          const splitQuery = (rawUrl.split('?')[1] || '').split('#')[0];
          new URLSearchParams(splitQuery).forEach((v, k) => searchParams.set(k, v));
          new URLSearchParams(splitHash).forEach((v, k) => searchParams.set(k, v));
        }

        const accessToken = searchParams.get('access_token');
        const refreshToken = searchParams.get('refresh_token');
        const code = searchParams.get('code');
        const errorDesc = searchParams.get('error_description') || searchParams.get('error');

        if (errorDesc) {
          throw new Error(decodeURIComponent(errorDesc.replace(/\+/g, ' ')));
        }

        if (accessToken && refreshToken) {
          const { data, error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) throw error;
          if (data?.session) {
            posthog.identify(data.session.user.id, { email: data.session.user.email });
            Sentry.setUser({ id: data.session.user.id, email: data.session.user.email });
            trackEvent('user_signed_in', { email: data.session.user.email, provider: 'google' });
            onSuccess(data.session.user);
          }
        } else if (code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
          if (data?.session) {
            posthog.identify(data.session.user.id, { email: data.session.user.email });
            Sentry.setUser({ id: data.session.user.id, email: data.session.user.email });
            trackEvent('user_signed_in', { email: data.session.user.email, provider: 'google' });
            onSuccess(data.session.user);
          }
        }
      } catch (err: any) {
        console.error('[Cuboidal AuthView] OAuth callback error:', err);
        Sentry.captureException(err);
        setErrorMessage(err.message || 'Google Sign-In failed to authenticate.');
      } finally {
        setLoading(false);
      }
    };

    // Listen for live OAuth callbacks when app is already open
    if (window.cuboidalAPI?.receive) {
      window.cuboidalAPI.receive('oauth-callback', (url: string) => {
        handleOAuthUrl(url);
      });
    }

    // Check if an OAuth deep link woke the app from cold start
    if (window.cuboidalAPI?.invoke) {
      window.cuboidalAPI.invoke('get-pending-oauth-url').then((pendingUrl: string | null) => {
        if (pendingUrl) {
          handleOAuthUrl(pendingUrl);
        }
      }).catch((err: any) => {
        console.warn('Error reading pending OAuth URL:', err);
      });
    }
  }, [onSuccess]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessNotice(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMessage('Please fill in both email and password.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);

    try {
      if (isSignUp) {
        // Sign Up with Supabase
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: password,
        });

        if (error) throw error;

        trackEvent('user_signed_up', { email: cleanEmail });

        if (data.session) {
          posthog.identify(data.session.user.id, { email: cleanEmail });
          Sentry.setUser({ id: data.session.user.id, email: cleanEmail });
          onSuccess(data.session.user);
        } else {
          setSuccessNotice('Account created! Please check your email to confirm your account, then sign in.');
          setIsSignUp(false);
        }
      } else {
        // Sign In with Supabase
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: password,
        });

        if (error) throw error;

        trackEvent('user_signed_in', { email: cleanEmail });
        if (data.session) {
          posthog.identify(data.session.user.id, { email: cleanEmail });
          Sentry.setUser({ id: data.session.user.id, email: cleanEmail });
          onSuccess(data.session.user);
        }
      }
    } catch (err: any) {
      console.error('[Cuboidal Auth] Error:', err);
      Sentry.captureException(err);
      setErrorMessage(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    try {
      setLoading(true);
      setErrorMessage(null);
      const redirectTo = 'https://cuboidal.vercel.app/auth/callback';
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;

      if (data?.url) {
        if (window.cuboidalAPI?.invoke) {
          await window.cuboidalAPI.invoke('open-external-url', data.url);
        } else {
          window.location.href = data.url;
        }
      }
    } catch (err: any) {
      console.error('[Cuboidal Auth] Google auth error:', err);
      Sentry.captureException(err);
      setErrorMessage(err.message || 'Google authentication failed.');
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-screen bg-[#f4faff] text-[#0d0d0d] font-inter select-none overflow-hidden">
      
      {/* Left Form Panel */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-8 sm:p-12 md:p-14 relative z-10 overflow-y-auto">
        
        {/* Top Logo */}
        <div>
          <img 
            src={logoImg} 
            alt="Cuboidal" 
            className="h-9 w-auto object-contain cursor-default" 
          />
        </div>

        {/* Form Container */}
        <div className="w-full max-w-sm mx-auto my-auto py-8">
          
          {/* Header */}
          <div className="text-center mb-7 space-y-1.5">
            <h1 className="text-2xl sm:text-[26px] font-bold font-inter text-[#0d0d0d] tracking-tight">
              {isSignUp ? 'Create Your Account' : "Let's Get You Started!"}
            </h1>
            <p className="text-sm font-afacad text-[#71717a]">
              {isSignUp 
                ? 'Create your account with Cuboidal' 
                : 'Login below to get started with Cuboidal'}
            </p>
          </div>

          {/* Error / Success Alerts */}
          {errorMessage && (
            <div className="mb-4 p-3 rounded-[10px] bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successNotice && (
            <div className="mb-4 p-3 rounded-[10px] bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successNotice}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Email Field */}
            <div className="space-y-1.5">
              <label className="block text-sm font-medium font-inter text-[#0d0d0d]">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="mohit@outlook.com"
                className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#e4e4e7] bg-white text-[#0d0d0d] text-sm placeholder:text-[#a1a1aa] focus:outline-none focus:ring-2 focus:ring-[#6d1f93]/20 focus:border-[#6d1f93] transition-all shadow-xs"
              />
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium font-inter text-[#0d0d0d]">
                  Password
                </label>
                {!isSignUp && (
                  <button
                    type="button"
                    onClick={() => setErrorMessage('Password reset link feature is coming soon.')}
                    className="text-xs font-inter text-[#0d0d0d] hover:text-[#6d1f93] transition-colors"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#e4e4e7] bg-white text-[#0d0d0d] text-sm focus:outline-none focus:ring-2 focus:ring-[#6d1f93]/20 focus:border-[#6d1f93] transition-all shadow-xs"
              />
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 rounded-[10px] bg-[#6d1f93] hover:bg-[#5a187b] active:scale-[0.99] text-white font-medium text-sm transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <span>{isSignUp ? 'Create' : 'Login'}</span>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-6 flex items-center justify-center">
            <div className="w-full border-t border-[#e4e4e7]"></div>
            <span className="absolute bg-[#f4faff] px-3 text-[10px] font-semibold tracking-wider text-[#a1a1aa] uppercase font-inter">
              OR CONTINUE WITH
            </span>
          </div>

          {/* Google SSO Button */}
          <button
            type="button"
            onClick={handleGoogleAuth}
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-[10px] border border-[#e4e4e7] bg-white hover:bg-neutral-50 active:scale-[0.99] text-[#0d0d0d] font-medium text-sm flex items-center justify-center gap-2.5 transition-all shadow-xs cursor-pointer disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>Google</span>
          </button>

          {/* Toggle Sign Up / Sign In */}
          <div className="text-center pt-5">
            <p className="text-xs font-inter text-[#71717a]">
              {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setErrorMessage(null);
                  setSuccessNotice(null);
                }}
                className="font-semibold text-[#6d1f93] hover:underline transition-all"
              >
                {isSignUp ? 'Login' : 'Create'}
              </button>
            </p>
          </div>

        </div>

        {/* Empty bottom space to balance logo */}
        <div className="h-6" />

      </div>

      {/* Right Hero Banner Panel */}
      <div className="hidden lg:flex w-1/2 p-4 h-full">
        <div className="w-full h-full rounded-[20px] overflow-hidden relative shadow-sm border border-[#e4e4e7]/60">
          <img
            src={authBannerSrc}
            onError={() => setAuthBannerSrc(authBannerFallback)}
            alt="Cuboidal Digital Horizon"
            className="w-full h-full object-cover object-center rounded-[20px]"
          />
        </div>
      </div>

    </div>
  );
}
