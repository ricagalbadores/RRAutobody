import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Car,
  CheckCircle2,
  Film,
  MailCheck,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  DEFAULT_HERO_BANNER,
  registerWithPassword,
  resendVerificationEmail,
  signInWithGoogle,
  signInWithPassword,
  signOutAccount,
} from '../lib/platformFirebase';
import {
  ACCOUNT_TYPE_LABELS,
  type AccountType,
  type PlatformCommerceConfig,
} from '../types/platform';

interface AuthLandingViewProps {
  user: User | null;
  platformConfig: PlatformCommerceConfig;
  initialMode?: 'landing' | 'signin' | 'signup';
  onBrowsePublic: () => void;
  onAuthUpdated: (signupMeta?: {
    displayName: string;
    username: string;
    accountType: AccountType;
    businessName: string;
  }) => Promise<void>;
}

const ACCOUNT_TYPES: AccountType[] = [
  'enthusiast',
  'autobody_shop',
  'automotive_business',
  'mechanic',
  'seller',
  'regular',
];

export function AuthLandingView({
  user,
  platformConfig,
  initialMode = 'landing',
  onBrowsePublic,
  onAuthUpdated,
}: AuthLandingViewProps) {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>(
    initialMode === 'signup' ? 'signup' : 'signin',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('enthusiast');
  const [businessName, setBusinessName] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isBusinessType =
    accountType === 'autobody_shop' ||
    accountType === 'automotive_business' ||
    accountType === 'mechanic' ||
    accountType === 'seller';

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await signInWithGoogle();
      await onAuthUpdated();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      if (authMode === 'signup') {
        const cleanName = displayName.trim();
        const cleanUser = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
        if (cleanName.length < 2) {
          throw new Error('Display name must be at least 2 characters.');
        }
        if (cleanUser.length < 3) {
          throw new Error('Username must be at least 3 letters, numbers, or underscores.');
        }
        const meta = {
          displayName: cleanName,
          username: cleanUser,
          accountType,
          businessName: isBusinessType ? businessName.trim() : '',
        };
        try {
          window.localStorage.setItem('apexline_pending_signup', JSON.stringify(meta));
        } catch {
          // Ignore storage error
        }
        const created = await registerWithPassword({
          email,
          password,
          displayName: cleanName,
          username: cleanUser,
          accountType,
          businessName: meta.businessName,
        });
        await onAuthUpdated(meta);
        if (!created.emailVerified) {
          setStatusMessage(
            `Verification link sent to ${email}. Click the link in your inbox, then press "I've Verified — Reload Session".`,
          );
        }
      } else {
        await signInWithPassword(email, password);
        await onAuthUpdated();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (msg.includes('auth/operation-not-allowed')) {
        setErrorMessage(
          'Email/Password sign-in is not yet toggled on in Firebase Console. Use Google Sign-In below or enable Email/Password under Authentication → Sign-in method.',
        );
      } else {
        setErrorMessage(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReloadVerification = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      await user.reload();
      await user.getIdToken(true);
      if (user.emailVerified) {
        let meta:
          | {
              displayName: string;
              username: string;
              accountType: AccountType;
              businessName: string;
            }
          | undefined;
        try {
          const raw = window.localStorage.getItem('apexline_pending_signup');
          if (raw) meta = JSON.parse(raw) as typeof meta;
        } catch {
          // Ignore
        }
        await onAuthUpdated(meta);
      } else {
        setErrorMessage('Email is still unverified. Check your inbox/spam folder and try again.');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to refresh session.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      await resendVerificationEmail(user);
      setStatusMessage(`Verification email resent to ${user.email || 'your email'}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not resend email right now.');
    } finally {
      setBusy(false);
    }
  };

  if (user && !user.emailVerified) {
    return (
      <div className="min-h-screen bg-[#0a0b0e] text-[#f4f5f7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#12141a] border border-white/10 rounded-xl p-7 space-y-5">
          <div className="w-12 h-12 rounded-lg bg-[#dc2626]/15 border border-[#dc2626]/40 flex items-center justify-center text-[#f87171]">
            <MailCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[#9ca3af]">
              Email Verification Required
            </p>
            <h1 className="text-2xl font-bold text-white mt-1">Verify your email to unlock posting & trading</h1>
            <p className="text-sm text-[#9ca3af] mt-2 leading-relaxed">
              We sent a verification link to <span className="text-white font-medium">{user.email}</span>. Open
              that link to verify your account, then reload below.
            </p>
          </div>

          {statusMessage && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
              {statusMessage}
            </div>
          )}
          {errorMessage && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
              {errorMessage}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleReloadVerification()}
              className="w-full py-2.5 px-4 bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
              I&apos;ve Verified — Reload Session
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleResendVerification()}
              className="w-full py-2.5 px-4 bg-[#1a1d24] hover:bg-[#232732] border border-white/10 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
            >
              Resend Verification Email
            </button>
            <div className="flex items-center justify-between pt-2 text-xs text-[#9ca3af]">
              <button
                type="button"
                onClick={onBrowsePublic}
                className="hover:text-white underline underline-offset-4"
              >
                Browse Public Marketplace &amp; Feed
              </button>
              <button
                type="button"
                onClick={() => void signOutAccount()}
                className="hover:text-white text-rose-300"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0b0e] text-[#f4f5f7]">
      {/* Top Bar */}
      <header className="border-b border-white/10 bg-[#0d0f14]/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#dc2626] flex items-center justify-center text-white font-bold tracking-tight">
              AX
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-white">
                {platformConfig.platformName || 'APEXLINE'}
              </span>
              <span className="hidden sm:inline-block ml-2.5 text-xs font-mono text-[#9ca3af]">
                AUTOMOTIVE NETWORK &amp; MARKETPLACE
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBrowsePublic}
              className="px-4 py-2 rounded-lg bg-[#161922] hover:bg-[#1f2430] border border-white/10 text-xs sm:text-sm font-medium text-white transition-colors"
            >
              Explore Feed &amp; Marketplace
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Hero Showcase */}
        <section className="lg:col-span-7 space-y-6">
          <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#12141a]">
            <img
              src={DEFAULT_HERO_BANNER}
              alt="Custom automotive garage and community builds"
              className="w-full h-64 sm:h-80 object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0b0e] via-[#0a0b0e]/45 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-6 sm:p-8">
              <p className="text-xs font-mono uppercase tracking-wider text-[#f87171] mb-2">
                Social Network · Reels · 24h Stories · Verified Parts Marketplace
              </p>
              <h1 className="text-2xl sm:text-4xl font-bold text-white leading-tight">
                {platformConfig.heroHeadline}
              </h1>
            </div>
          </div>

          <p className="text-sm sm:text-base text-[#b3b8c2] leading-relaxed">
            {platformConfig.heroSubheadline}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#12141a] border border-white/10 space-y-1.5">
              <div className="flex items-center gap-2 text-white font-semibold text-sm">
                <Wrench className="w-4 h-4 text-[#dc2626]" />
                Shop &amp; Builder Profiles
              </div>
              <p className="text-xs text-[#9ca3af] leading-relaxed">
                Dedicated pages for auto body shops, custom fabricators, mechanics, parts sellers, and enthusiasts.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#12141a] border border-white/10 space-y-1.5">
              <div className="flex items-center gap-2 text-white font-semibold text-sm">
                <Film className="w-4 h-4 text-[#3b82f6]" />
                24h Stories &amp; Vertical Reels
              </div>
              <p className="text-xs text-[#9ca3af] leading-relaxed">
                Post spray-booth time-lapses, before-and-after collision repairs, detailing, and car show clips.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#12141a] border border-white/10 space-y-1.5">
              <div className="flex items-center gap-2 text-white font-semibold text-sm">
                <ShoppingBag className="w-4 h-4 text-emerald-400" />
                15-Category Marketplace
              </div>
              <p className="text-xs text-[#9ca3af] leading-relaxed">
                List parts, wheels, paint supplies, or services with transparent {platformConfig.defaultCommissionPct}% base commission &amp; Stripe Connect payouts.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#12141a] border border-white/10 space-y-1.5">
              <div className="flex items-center gap-2 text-white font-semibold text-sm">
                <MessageSquare className="w-4 h-4 text-amber-400" />
                Live Messenger &amp; Group Chats
              </div>
              <p className="text-xs text-[#9ca3af] leading-relaxed">
                Direct and group conversations with photo/video sharing, shared marketplace listings, read receipts, and live presence.
              </p>
            </div>
          </div>
        </section>

        {/* Right Auth Card */}
        <section className="lg:col-span-5 bg-[#12141a] border border-white/10 rounded-xl p-6 sm:p-7 space-y-5">
          <div className="flex border-b border-white/10 pb-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setAuthMode('signin');
                setErrorMessage(null);
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-colors ${
                authMode === 'signin'
                  ? 'bg-[#dc2626] text-white'
                  : 'bg-[#1a1d24] text-[#9ca3af] hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('signup');
                setErrorMessage(null);
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-colors ${
                authMode === 'signup'
                  ? 'bg-[#dc2626] text-white'
                  : 'bg-[#1a1d24] text-[#9ca3af] hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGoogleSignIn()}
            className="w-full py-2.5 px-4 rounded-lg bg-white text-[#0a0b0e] hover:bg-neutral-200 font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <ShieldCheck className="w-4 h-4 text-[#dc2626]" />
            Continue with Google (Instant Verified Access)
          </button>

          <div className="flex items-center gap-3 text-xs text-[#6b7280]">
            <div className="flex-1 h-px bg-white/10" />
            <span>OR USE EMAIL &amp; PASSWORD</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          {statusMessage && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
              {errorMessage}
            </div>
          )}

          <form onSubmit={(e) => void handlePasswordSubmit(e)} className="space-y-3.5">
            {authMode === 'signup' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#b3b8c2] mb-1">
                      Full Name / Display Name
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#dc2626]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#b3b8c2] mb-1">
                      Username (@handle)
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                      placeholder="rivera_customs"
                      className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white font-mono focus:outline-none focus:border-[#dc2626]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#b3b8c2] mb-1">
                    Account Type
                  </label>
                  <select
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as AccountType)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#dc2626]"
                  >
                    {ACCOUNT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {ACCOUNT_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </div>

                {isBusinessType && (
                  <div>
                    <label className="block text-xs font-medium text-[#b3b8c2] mb-1">
                      Shop / Business Name
                    </label>
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. Precision Collision & Paint"
                      className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#dc2626]"
                    />
                  </div>
                )}
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-[#b3b8c2] mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@shop.com"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#dc2626]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#b3b8c2] mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#dc2626]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {busy
                ? 'Please wait...'
                : authMode === 'signup'
                  ? 'Create Verified Account'
                  : 'Sign In to APEXLINE'}
            </button>
          </form>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-[#9ca3af]">
            <span className="flex items-center gap-1.5">
              <Car className="w-3.5 h-3.5 text-[#3b82f6]" />
              Public profiles &amp; private mode
            </span>
            <span className="flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Commission-backed payouts
            </span>
          </div>
        </section>
      </main>
    </div>
  );
}
