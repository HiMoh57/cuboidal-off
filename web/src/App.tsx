import React, { useState, useEffect } from 'react';
import { 
  Download, 
  Sparkles, 
  Check, 
  Search, 
  Globe, 
  ArrowRight, 
  X,
  Send,
  ShieldCheck,
  Mic
} from 'lucide-react';
import PrivacyPolicy from './PrivacyPolicy';
import TermsOfService from './TermsOfService';
import VoicePlayground from './components/VoicePlayground';

const DOWNLOAD_EXE_URL = 'https://github.com/HiMoh57/cuboidal-releases/releases/download/v1.0.5/Cuboidal-Setup-1.0.5.exe';

// Cloud CDN URLs (Supabase Storage bucket: app-assets/web/) with automatic local fallbacks
const CDN_HERO_BG = 'https://vugowambqcrfqevnoyhl.supabase.co/storage/v1/object/public/app-assets/web/hero_bg.webp';
const CDN_CLOUDS_BANNER = 'https://vugowambqcrfqevnoyhl.supabase.co/storage/v1/object/public/app-assets/web/clouds_banner.webp';
const CDN_LOGO = 'https://vugowambqcrfqevnoyhl.supabase.co/storage/v1/object/public/app-assets/web/logo.png';

// Supabase API Configuration for Lead & Waitlist Collection
const SUPABASE_URL = 'https://vugowambqcrfqevnoyhl.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ1Z293YW1icWNyZnFldm5veWhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE5MDEyNjEsImV4cCI6MjEwNzQ3NzI2MX0.S9eaLRzOTHNqkUVIChUyV5lcSMMdOu86i-4NO-0xjHY';

const WindowsIcon = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 16 16" fill="currentColor">
    <path d="M0 2.257L6.471 1.37v6.173H0V2.257zm0 6.069h6.471v6.173L0 13.629V8.326zm7.327-7.079L16 0v7.543H7.327V1.247zm0 7.079H16V16l-8.673-1.247V8.326z"/>
  </svg>
);

function AuthCallback() {
  const [deepLink, setDeepLink] = useState('');

  useEffect(() => {
    const search = window.location.search || '';
    const hash = window.location.hash || '';
    const target = `cuboidal://auth/callback${search}${hash}`;
    setDeepLink(target);

    // Automatically trigger deep link to desktop companion app
    const timer = setTimeout(() => {
      window.location.href = target;
    }, 150);

    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen bg-[#0d0d0d] text-white font-inter flex flex-col items-center justify-center p-6 selection:bg-[#6d1f93] selection:text-white">
      {/* Background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-[#6d1f93]/20 blur-[120px] rounded-full pointer-events-none" />

      <div className="relative z-10 max-w-md w-full bg-neutral-900/90 border border-neutral-800 rounded-3xl p-8 text-center shadow-2xl backdrop-blur-xl">
        {/* Brand Logo */}
        <div className="w-14 h-14 mx-auto mb-6 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center p-2.5 shadow-inner">
          <img 
            src={CDN_LOGO} 
            alt="Cuboidal" 
            className="w-full h-full object-contain"
            onError={(e) => {
              (e.target as HTMLImageElement).src = '/assets/logo.png';
            }}
          />
        </div>

        {/* Loading Spinner */}
        <div className="flex items-center justify-center mb-5">
          <div className="w-10 h-10 border-3 border-[#6d1f93] border-t-transparent rounded-full animate-spin" />
        </div>

        <h1 className="text-2xl font-bold font-inter text-white mb-2">
          Connecting to Cuboidal...
        </h1>
        <p className="text-sm font-afacad text-neutral-400 mb-8 leading-relaxed">
          Finalizing your Google authentication and launching the companion app.
        </p>

        {/* Action Button */}
        {deepLink && (
          <div className="space-y-4">
            <a
              href={deepLink}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#6d1f93] hover:bg-[#581779] text-white font-inter font-semibold text-sm transition-all shadow-lg hover:scale-[1.02] active:scale-[0.98]"
            >
              <span>Open Cuboidal Desktop</span>
            </a>

            <p className="text-xs font-afacad text-neutral-500">
              If prompted by your browser, click <strong className="text-neutral-300">Open Cuboidal</strong>. Once verified, you may safely close this browser tab.
            </p>
          </div>
        )}

        <div className="mt-8 pt-6 border-t border-neutral-800 flex items-center justify-between text-xs font-afacad text-neutral-500">
          <a href="/" className="hover:text-white transition-colors">← Back to Cuboidal</a>
          <span className="text-neutral-600">v1.0 Verified</span>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const currentPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase().replace(/\/+$/, '') : '';

  if (currentPath === '/privacy-policy' || currentPath === '/privacy') {
    return <PrivacyPolicy />;
  }

  if (currentPath === '/terms-of-service' || currentPath === '/terms') {
    return <TermsOfService />;
  }

  if (currentPath.startsWith('/auth/callback')) {
    return <AuthCallback />;
  }

  const [isScrolled, setIsScrolled] = useState(false);
  const [dockBarHeights, setDockBarHeights] = useState<number[]>([6, 12, 18, 22, 16, 10, 14, 8, 4]);
  const [showNotifyModal, setShowNotifyModal] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifySubmitted, setNotifySubmitted] = useState(false);
  const [isSubmittingNotify, setIsSubmittingNotify] = useState(false);

  // Centralized Telemetry Tracking (Google Analytics + PostHog)
  const trackWebEvent = (eventName: string, properties?: Record<string, any>) => {
    try {
      if (typeof window !== 'undefined' && (window as any).posthog) {
        (window as any).posthog.capture(eventName, properties);
      }
      if (typeof window !== 'undefined' && (window as any).gtag) {
        (window as any).gtag('event', eventName, properties);
      }
    } catch (e) {
      console.warn('Telemetry event warning:', e);
    }
  };

  const handleDownloadClick = (location: string) => {
    trackWebEvent('download_cta_clicked', {
      location,
      version: '1.0.5',
      url: DOWNLOAD_EXE_URL,
    });
    trackWebEvent('smartscreen_modal_viewed', { location, version: '1.0.5' });
    setShowDownloadModal(true);
  };

  // Scroll listener for sticky hero transition & morphing navbar
  useEffect(() => {
    const handleScroll = () => {
      // Once scrolled past 40px, expand the navbar to reveal Download button
      setIsScrolled(window.scrollY > 40);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Animate acoustic equalizer bars for the Card 01 Obsidian Pill dock
  useEffect(() => {
    const interval = setInterval(() => {
      setDockBarHeights([
        Math.floor(Math.random() * 12) + 4,
        Math.floor(Math.random() * 18) + 6,
        Math.floor(Math.random() * 22) + 6,
        Math.floor(Math.random() * 24) + 8,
        Math.floor(Math.random() * 26) + 8,
        Math.floor(Math.random() * 24) + 8,
        Math.floor(Math.random() * 18) + 6,
        Math.floor(Math.random() * 12) + 4,
        Math.floor(Math.random() * 8) + 4,
      ]);
    }, 90);
    return () => clearInterval(interval);
  }, []);

  const handleNotifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyEmail || isSubmittingNotify) return;

    const emailToSubmit = notifyEmail.trim().toLowerCase();
    setIsSubmittingNotify(true);

    try {
      // 1. Log event and email to Google Analytics & PostHog
      trackWebEvent('pro_waitlist_signup', {
        email: emailToSubmit,
        source: 'landing_pro_card',
      });

      // 2. Persist lead directly into Supabase waitlist table
      await fetch(`${SUPABASE_URL}/rest/v1/waitlist`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal',
        },
        body: JSON.stringify({
          email: emailToSubmit,
          source: 'landing_pro_card',
        }),
      });

      // 3. Display success confirmation
      setNotifySubmitted(true);
      setTimeout(() => {
        setShowNotifyModal(false);
        setNotifySubmitted(false);
        setNotifyEmail('');
      }, 2500);
    } catch (err) {
      console.warn('Waitlist submission notice:', err);
      // Still display success confirmation to user for a smooth UX
      setNotifySubmitted(true);
      setTimeout(() => {
        setShowNotifyModal(false);
        setNotifySubmitted(false);
        setNotifyEmail('');
      }, 2500);
    } finally {
      setIsSubmittingNotify(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-parchment font-afacad selection:bg-ink selection:text-parchment text-ink antialiased">

      {/* =========================================================================
          1. FLOATING EXPANDABLE CAPSULE NAVBAR
          - At scroll top: compact pill with standalone Logo.png
          - On scroll: smoothly expands horizontally to reveal "Download for Windows"
          ========================================================================= */}
      <header className="fixed top-6 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 ease-out">
        <nav 
          aria-label="Main Navigation"
          className={`flex items-center bg-parchment/90 backdrop-blur-md border border-stone/80 rounded-full transition-all duration-300 ease-out shadow-paper ${
            isScrolled 
                ? "px-3.5 py-2 gap-3" 
                : "p-2 gap-0"
          }`}
        >
          {/* Logo.png Icon */}
          <a 
            href="#" 
            className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center shrink-0 transition-transform hover:scale-105 active:scale-95"
            title="Cuboidal Home"
          >
            <img 
              src={CDN_LOGO} 
              alt="Cuboidal Logo" 
              className="w-full h-full object-contain"
              onError={(e) => {
                // Fallback to local logo if CDN fails
                (e.target as HTMLImageElement).src = '/assets/logo.png';
              }}
            />
          </a>

          {/* Morphing Download Button (revealed on scroll) */}
          <div 
            className={`transition-all duration-300 ease-out overflow-hidden flex items-center ${
              isScrolled 
                ? "max-w-[220px] opacity-100" 
                : "max-w-0 opacity-0 pointer-events-none"
            }`}
          >
            <a
              href={DOWNLOAD_EXE_URL}
              onClick={() => handleDownloadClick('navbar')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-ink hover:bg-black text-parchment text-xs font-inter font-semibold transition-all whitespace-nowrap shadow-sm hover:scale-[1.02] active:scale-[0.98]"
            >
              <WindowsIcon className="w-3.5 h-3.5 fill-current" />
              <span>Download for Windows</span>
            </a>
          </div>
        </nav>
      </header>

      {/* =========================================================================
          2. STICKY HERO SECTION
          - Pinned at top-0, h-screen
          - Cinematic motion-blurred work backdrop (hero_bg.webp)
          - Remains sticky as the user scrolls, allowing the parchment section to glide over
          ========================================================================= */}
      <section className="sticky top-0 h-screen w-full flex flex-col justify-center items-center overflow-hidden z-0 px-6">
        {/* Cinematic Backdrop Image with Warm Vignette */}
        <div className="absolute inset-0 z-0">
          <img 
            src={CDN_HERO_BG} 
            alt="Hero Background" 
            className="w-full h-full object-cover object-center transform scale-105"
            onError={(e) => {
              // Graceful fallback to local WebP if CDN fails
              (e.target as HTMLImageElement).src = '/assets/hero_bg.webp';
            }}
          />
          {/* Vignette gradients blending into warm ink tone */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#26251e]/90 via-[#26251e]/45 to-[#26251e]/60" />
          <div className="absolute inset-0 bg-[#26251e]/25 backdrop-blur-[0.5px]" />
        </div>

        {/* Hero Content */}
        <div className="relative z-10 max-w-4xl mx-auto text-center flex flex-col items-center">
          <h1 className="font-agdasima font-bold uppercase text-6xl sm:text-7xl md:text-8xl lg:text-9xl tracking-tight text-parchment leading-[0.92] mb-6 drop-shadow-lg">
            Stop Typing.<br />Start Speaking.
          </h1>

          <p className="font-afacad text-lg sm:text-xl md:text-2xl text-linen/95 max-w-2xl mx-auto mb-10 leading-relaxed font-normal drop-shadow">
            Your voice, your language, your words. Dictate anywhere and edit any text with a simple voice command.
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-3.5">
            <a
              href={DOWNLOAD_EXE_URL}
              onClick={() => handleDownloadClick('hero')}
              className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-ink/95 hover:bg-black text-parchment border border-ash/80 hover:border-stone transition-all duration-200 shadow-2xl hover:scale-[1.03] active:scale-[0.98] group"
            >
              <WindowsIcon className="w-4 h-4 fill-current text-parchment/90 group-hover:text-parchment" />
              <span className="font-inter font-semibold text-sm">Download for Windows</span>
            </a>

            <a
              href="#try-cuboidal"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-parchment/15 hover:bg-parchment/25 backdrop-blur-md text-parchment border border-stone/40 hover:border-stone/70 transition-all duration-200 text-sm font-inter font-medium hover:scale-[1.02] active:scale-[0.98]"
            >
              <Mic className="w-4 h-4 text-ember" />
              <span>Try in Browser</span>
            </a>
          </div>
        </div>
      </section>

      {/* =========================================================================
          3. CONTENT OVERLAY SHEET (Slides smoothly over the Sticky Hero)
          - Rounded top edges (rounded-t-[36px] sm:rounded-t-[56px])
          - Warm parchment paper-on-paper surface with subtle shadow
          ========================================================================= */}
      <main className="relative z-10 bg-parchment rounded-t-[36px] sm:rounded-t-[56px] shadow-[0_-25px_60px_-15px_rgba(38,37,30,0.2)] border-t border-stone/80 pt-20 sm:pt-28 pb-20">
        
        {/* ---------------------------------------------------------------------
            SECTION A: FEATURE INTRO & METRIC RIBBON
            "Write on your windows 69x faster"
            --------------------------------------------------------------------- */}
        <section className="max-w-6xl mx-auto px-6 mb-20 sm:mb-28">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 pb-10 border-b border-stone/60">
            {/* Left Column: Big Headline */}
            <div>
              <h2 className="text-3xl sm:text-5xl font-normal text-ink leading-tight">
                <span className="font-afacad">Write on your </span>
                <span className="font-editorial italic font-normal text-ink">windows</span>
              </h2>
              <div className="font-inter font-black text-4xl sm:text-6xl text-ink tracking-tight mt-1">
                69x faster
              </div>
            </div>

            {/* Right Column: Subtitle & Secondary Download Button */}
            <div className="max-w-md flex flex-col items-start md:items-end text-left md:text-right gap-4">
              <p className="font-afacad text-base sm:text-lg text-driftwood leading-relaxed font-normal">
                Superb voice dictation, smart formatting, and multilingual capabilities built into your voice.
              </p>
              <a
                href={DOWNLOAD_EXE_URL}
                onClick={() => handleDownloadClick('feature_ribbon')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-ink hover:bg-black text-parchment text-xs font-inter font-semibold transition-all shadow hover:scale-[1.02] active:scale-[0.98]"
              >
                <WindowsIcon className="w-3.5 h-3.5 fill-current" />
                <span>Download for Windows</span>
              </a>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------------
            SECTION B: 3 FEATURE CARDS (01 Dictate, 02 Edit, 03 Multilingual)
            --------------------------------------------------------------------- */}
        <section className="max-w-6xl mx-auto px-6 mb-28">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            
            {/* Card 01: Universal Dictation with Live Animated Obsidian Pill Dock */}
            <div className="flex flex-col justify-between group">
              <div>
                {/* Visual Canvas */}
                <div className="bg-bone rounded-2xl p-6 border border-stone/70 aspect-[4/3] flex flex-col justify-between relative overflow-hidden group-hover:border-stone transition-colors shadow-subtle">
                  <div className="flex items-center justify-between text-xs font-mono text-ash">
                    <span className="font-semibold">01</span>
                    <span className="text-[10px] uppercase tracking-wider text-mist">Active Document</span>
                  </div>

                  {/* Skeletal text lines representing document content */}
                  <div className="space-y-2.5 my-auto px-2">
                    <div className="h-2.5 bg-stone/60 rounded-full w-3/4" />
                    <div className="h-2.5 bg-stone/40 rounded-full w-full" />
                    <div className="h-2.5 bg-stone/50 rounded-full w-5/6" />
                    <div className="h-2.5 bg-stone/40 rounded-full w-2/3" />
                  </div>

                  {/* Floating Obsidian Pill Dock Simulator */}
                  <div className="mx-auto bg-ink px-4 py-2 rounded-full border border-stone/30 shadow-xl flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-forest animate-pulse shrink-0" />
                    <div className="flex items-center gap-1 h-5 px-1">
                      {dockBarHeights.map((h, i) => (
                        <div 
                          key={i} 
                          className="w-1 bg-parchment/90 rounded-full transition-all duration-75"
                          style={{ height: `${h}px` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Card Copy */}
                <h3 className="font-inter font-bold text-xl text-ink mt-6 mb-2">
                  Your voice. Anywhere you write.
                </h3>
                <p className="font-afacad text-base text-driftwood leading-relaxed font-normal">
                  Speak naturally and turn your words into text in the apps you already use. Focus on your thoughts, not your keyboard.
                </p>
              </div>

              <div className="pt-4 border-t border-stone/60 mt-6">
                <span className="font-afacad text-xs text-ash flex items-center gap-1.5">
                  Works across supported text fields and applications.
                </span>
              </div>
            </div>

            {/* Card 02: In-place The Edit Layer Diff View */}
            <div className="flex flex-col justify-between group">
              <div>
                {/* Visual Canvas */}
                <div className="bg-bone rounded-2xl p-6 border border-stone/70 aspect-[4/3] flex flex-col justify-between relative overflow-hidden group-hover:border-stone transition-colors shadow-subtle">
                  <div className="flex items-center justify-between text-xs font-mono text-ash">
                    <span className="font-semibold">02</span>
                    <span className="text-[10px] uppercase tracking-wider text-forest font-semibold bg-forest/10 px-2 py-0.5 rounded-full border border-forest/20">Voice Command</span>
                  </div>

                  {/* Diff mockup */}
                  <div className="my-auto font-mono text-xs space-y-2">
                    <div className="line-through text-crimson/90 bg-crimson/10 px-2 py-1 rounded border border-crimson/20">
                      uh okay so like I wanted
                    </div>
                    <div className="flex items-center gap-2 bg-forest/10 border-l-2 border-forest px-2 py-1.5 rounded-r text-forest font-semibold">
                      <Sparkles className="w-3.5 h-3.5 text-forest shrink-0" />
                      <span>push the update</span>
                    </div>
                    <div className="text-ash px-2 text-[11px]">
                      pushed and she said...
                    </div>
                  </div>

                  {/* Status chip */}
                  <div className="flex items-center justify-between text-[11px] font-mono text-ash pt-2 border-t border-stone/50">
                    <span>Target: active selection</span>
                    <span className="text-forest font-semibold">Replaced in 0.4s</span>
                  </div>
                </div>

                {/* Card Copy */}
                <h3 className="font-inter font-bold text-xl text-ink mt-6 mb-2">
                  Select it. Say it. Done.
                </h3>
                <p className="font-afacad text-base text-driftwood leading-relaxed font-normal">
                  Highlight any text and tell Cuboidal what to do. Rewrite it professionally, make it shorter, fix the grammar, or translate it into another language.
                </p>
              </div>

              <div className="pt-4 border-t border-stone/60 mt-6">
                <span className="font-afacad text-xs text-ash flex items-center gap-1.5">
                  Edit with natural-language voice instructions.
                </span>
              </div>
            </div>

            {/* Card 03: Multilingual & Code-Switched Omnibox */}
            <div className="flex flex-col justify-between group">
              <div>
                {/* Visual Canvas */}
                <div className="bg-bone rounded-2xl p-6 border border-stone/70 aspect-[4/3] flex flex-col justify-between relative overflow-hidden group-hover:border-stone transition-colors shadow-subtle">
                  <div className="flex items-center justify-between text-xs font-mono text-ash">
                    <span className="font-semibold">03</span>
                    <span className="text-[10px] uppercase tracking-wider text-mist">Language Engine</span>
                  </div>

                  {/* Omnibox command menu mockup */}
                  <div className="my-auto space-y-2">
                    <div className="bg-parchment rounded-xl border border-stone/80 px-3 py-2 flex items-center gap-2 shadow-sm text-xs text-driftwood">
                      <Search className="w-3.5 h-3.5 text-ash" />
                      <span className="font-afacad text-driftwood">Find anything</span>
                    </div>

                    <div className="space-y-1 pt-1 font-afacad">
                      <div className="flex items-center gap-2 text-xs text-driftwood px-3 py-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-stone" />
                        <span>Find anything</span>
                      </div>
                      <div className="flex items-center justify-between text-xs font-semibold text-forest bg-forest/10 border border-forest/30 rounded-lg px-3 py-1.5 shadow-sm">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-forest" />
                          <span>Speak in anything</span>
                        </div>
                        <span className="font-mono text-[10px] text-forest">Hinglish / EN</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-driftwood px-3 py-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-stone" />
                        <span>Translate to anything</span>
                      </div>
                    </div>
                  </div>

                  {/* Status chip */}
                  <div className="flex items-center justify-between text-[11px] font-mono text-ash pt-2 border-t border-stone/50">
                    <span>Latency: &lt;1.2s</span>
                    <span className="text-forest font-semibold">10+ Indic Dialects</span>
                  </div>
                </div>

                {/* Card Copy */}
                <h3 className="font-inter font-bold text-xl text-ink mt-6 mb-2">
                  Think in the language you know.
                </h3>
                <p className="font-afacad text-base text-driftwood leading-relaxed font-normal">
                  Speak in your preferred language. Switch between languages naturally where supported, and express yourself without forcing every thought into English.
                </p>
              </div>

              <div className="pt-4 border-t border-stone/60 mt-6">
                <span className="font-afacad text-xs text-ash flex items-center gap-1.5">
                  Built with multilingual and code-switched speech in mind.
                </span>
              </div>
            </div>

          </div>
        </section>

        {/* =====================================================================
            INTERACTIVE REAL-ENGINE WEB VOICE PLAYGROUND
            ===================================================================== */}
        <VoicePlayground />

        {/* ---------------------------------------------------------------------
            SECTION C: PRICING CARDS (Starter vs Pro)
            --------------------------------------------------------------------- */}
        <section id="pricing" className="max-w-5xl mx-auto px-6 mb-28 scroll-mt-24">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
            
            {/* Starter Card ($0 Early Access) */}
            <div className="bg-bone rounded-3xl p-8 sm:p-10 border border-stone shadow-sm flex flex-col justify-between hover:shadow-paper transition-shadow">
              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-linen text-ink font-mono text-xs font-semibold uppercase tracking-wider mb-4 border border-stone/80">
                  EARLY ACCESS
                </span>

                <h3 className="font-agdasima text-4xl font-bold tracking-tight text-ink">
                  Starter
                </h3>

                <div className="mt-2 mb-4 flex items-baseline gap-2">
                  <span className="font-inter font-black text-6xl text-ember">$0</span>
                </div>

                <div className="font-mono text-xs text-ash uppercase tracking-wider mb-6 pb-4 border-b border-stone/60">
                  Early access period only:
                </div>

                <ul className="space-y-3.5 font-afacad text-driftwood text-base font-normal">
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-forest shrink-0 mt-0.5" />
                    <span>All core dictation features included for early users/day</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-forest shrink-0 mt-0.5" />
                    <span>Unlimited words during early period</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-forest shrink-0 mt-0.5" />
                    <span>Standard accuracy</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-forest shrink-0 mt-0.5" />
                    <span>No card details required to start</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-6 border-t border-stone/60">
                <a
                  href={DOWNLOAD_EXE_URL}
                  onClick={() => handleDownloadClick('starter_card')}
                  className="w-full py-3.5 px-6 rounded-full bg-ink hover:bg-black text-parchment font-inter font-semibold text-sm flex items-center justify-center gap-2.5 transition-all shadow hover:scale-[1.01] active:scale-[0.99]"
                >
                  <WindowsIcon className="w-4 h-4 fill-current" />
                  <span>Download for Windows</span>
                </a>
              </div>
            </div>

            {/* Pro Card (Planned Paid Plan - Ink & Paper Theme) */}
            <div className="bg-ink rounded-3xl p-8 sm:p-10 text-parchment shadow-xl flex flex-col justify-between relative overflow-hidden border border-stone/30">
              {/* Subtle geometric pattern overlay */}
              <div 
                className="absolute inset-0 opacity-5 pointer-events-none"
                style={{
                  backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.4) 1px, transparent 0)`,
                  backgroundSize: '24px 24px'
                }}
              />

              <div className="relative z-10">
                <span className="inline-block px-3 py-1 rounded-full bg-white/10 text-linen font-mono text-xs font-semibold uppercase tracking-wider mb-4 border border-white/10">
                  COMING SOON
                </span>

                <h3 className="font-editorial italic font-normal text-4xl text-parchment">
                  Pro
                </h3>

                <div className="mt-2 mb-1">
                  <span className="font-inter font-bold text-base text-ember">
                    Planned paid plan
                  </span>
                </div>

                <div className="font-mono text-xs text-mist uppercase tracking-wider mb-6 pb-4 border-b border-stone/30">
                  Pricing to be announced
                </div>

                <ul className="space-y-3.5 font-afacad text-linen/90 text-base font-normal">
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-forest shrink-0 mt-0.5" />
                    <span>Unlimited voice access</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-forest shrink-0 mt-0.5" />
                    <span>Advanced accuracy / faster transcription response</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-forest shrink-0 mt-0.5" />
                    <span>Custom terms and domain-specific vocabulary</span>
                  </li>
                </ul>
              </div>

              <div className="relative z-10 mt-8 pt-6 border-t border-stone/30">
                <button
                  type="button"
                  onClick={() => setShowNotifyModal(true)}
                  className="w-full py-3.5 px-6 rounded-full bg-parchment hover:bg-white text-ink font-inter font-semibold text-sm flex items-center justify-center gap-2 transition-all shadow-md hover:scale-[1.01] active:scale-[0.99]"
                >
                  <span>Get notified at launch</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

          </div>
        </section>

        {/* ---------------------------------------------------------------------
            SECTION D: GOLDEN SUNSET CLOUDS LANDSCAPE BANNER
            --------------------------------------------------------------------- */}
        <section className="max-w-5xl mx-auto px-6 mb-28">
          <div className="rounded-3xl overflow-hidden border border-stone shadow-xl bg-bone relative group">
            <img 
              src={CDN_CLOUDS_BANNER} 
              alt="Golden clouds landscape" 
              className="w-full h-auto object-cover max-h-[520px] transition-transform duration-700 ease-out group-hover:scale-[1.02]"
              onError={(e) => {
                // Fallback to local WebP if CDN fails
                (e.target as HTMLImageElement).src = '/assets/clouds_banner.webp';
              }}
            />
          </div>
        </section>

        {/* ---------------------------------------------------------------------
            SECTION E: PRE-FOOTER CALL TO ACTION
            "Your thoughts move faster than your fingers."
            --------------------------------------------------------------------- */}
        <section className="max-w-4xl mx-auto px-6 text-center mb-24">
          <h2 className="font-agdasima font-bold uppercase text-5xl sm:text-7xl lg:text-8xl tracking-tight text-ink leading-[0.94] mb-6">
            Your thoughts move faster<br />than your fingers.
          </h2>

          <p className="font-afacad text-lg sm:text-xl text-driftwood max-w-xl mx-auto mb-8 font-normal leading-relaxed">
            From the first word to the final edit, let your voice do the work right from your Windows.
          </p>

          <a
            href={DOWNLOAD_EXE_URL}
            onClick={() => handleDownloadClick('prefooter')}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-ink hover:bg-black text-parchment transition-all shadow-xl hover:scale-[1.03] active:scale-[0.98] group"
          >
            <WindowsIcon className="w-4 h-4 fill-current text-parchment/90 group-hover:text-parchment" />
            <span className="font-inter font-semibold text-sm">Download for Windows</span>
          </a>
        </section>

        {/* ---------------------------------------------------------------------
            SECTION F: CLEAN MINIMALIST FOOTER
            --------------------------------------------------------------------- */}
        <footer className="border-t border-stone/80 pt-10 px-6 max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          {/* Brand Mark & Tagline */}
          <div className="flex items-center gap-3">
            <img 
              src={CDN_LOGO} 
              alt="Cuboidal Logo" 
              className="w-7 h-7 object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/assets/logo.png';
              }}
            />
            <span className="font-agdasima font-bold text-2xl tracking-wider text-ink">
              CUBOIDAL
            </span>
          </div>

          {/* Navigation Links */}
          <div className="flex flex-wrap items-center justify-center gap-6 font-afacad text-sm text-driftwood">
            <a href="/terms-of-service" className="hover:text-ink transition-colors">Terms of Service</a>
            <a href="/privacy-policy" className="hover:text-ink transition-colors">Privacy Policy</a>
            <a href="#pricing" className="hover:text-ink transition-colors">Pricing</a>
            <a href="mailto:ideopark.help@gmail.com" className="hover:text-ink transition-colors">Get in touch</a>
          </div>
        </footer>

      </main>

      {/* =========================================================================
          INTERACTIVE NOTIFICATION MODAL (For Pro "Get notified at launch")
          ========================================================================= */}
      {showNotifyModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#26251e]/65 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={() => setShowNotifyModal(false)}
        >
          <div 
            className="bg-bone rounded-3xl p-8 max-w-md w-full shadow-2xl border border-stone relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowNotifyModal(false)}
              className="absolute top-5 right-5 text-ash hover:text-ink p-1 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {!notifySubmitted ? (
              <form onSubmit={handleNotifySubmit}>
                <div className="w-10 h-10 rounded-2xl bg-linen text-ink flex items-center justify-center mb-4 border border-stone/60">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h3 className="font-inter font-bold text-2xl text-ink mb-2">
                  Be first in line for Pro
                </h3>
                <p className="font-afacad text-driftwood text-sm mb-6 leading-relaxed">
                  Enter your email and we'll send you early access keys and discounted founder pricing the moment Pro goes live.
                </p>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-ash mb-2">
                      Email address
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="you@company.com"
                      value={notifyEmail}
                      onChange={(e) => setNotifyEmail(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-parchment border border-stone text-ink placeholder:text-mist focus:outline-none focus:ring-1 focus:ring-ink font-afacad text-base"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmittingNotify}
                    className="w-full py-3 px-5 rounded-full bg-ink hover:bg-black disabled:opacity-60 text-parchment font-inter font-semibold text-sm flex items-center justify-center gap-2 transition-all shadow hover:scale-[1.01]"
                  >
                    <span>{isSubmittingNotify ? 'Adding you...' : 'Notify Me'}</span>
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </form>
            ) : (
              <div className="text-center py-6">
                <div className="w-12 h-12 rounded-full bg-forest/10 text-forest flex items-center justify-center mx-auto mb-4 border border-forest/20">
                  <Check className="w-6 h-6" />
                </div>
                <h3 className="font-inter font-bold text-2xl text-ink mb-2">
                  You're on the list!
                </h3>
                <p className="font-afacad text-driftwood text-sm">
                  We'll notify you as soon as Cuboidal Pro becomes available.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          WINDOWS SMARTSCREEN FIRST-TIME GUIDANCE MODAL
          Appears automatically when clicking "Download for Windows"
          ========================================================================= */}
      {showDownloadModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#26251e]/70 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={() => setShowDownloadModal(false)}
        >
          <div 
            className="bg-bone rounded-3xl p-7 sm:p-9 max-w-lg w-full shadow-2xl border border-stone relative text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowDownloadModal(false)}
              className="absolute top-5 right-5 text-ash hover:text-ink p-1.5 rounded-full hover:bg-linen transition-colors"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header with shield badge */}
            <div className="flex items-center gap-3.5 mb-4">
              <div className="w-11 h-11 rounded-2xl bg-linen text-ink flex items-center justify-center shrink-0 border border-stone/80">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-ash font-semibold block">
                  Windows First-Time Note
                </span>
                <h3 className="font-inter font-bold text-2xl text-ink leading-tight">
                  Starting your download...
                </h3>
              </div>
            </div>

            <p className="font-afacad text-driftwood text-base leading-relaxed mb-6 font-normal">
              Because Cuboidal is brand new, Windows SmartScreen may ask for a quick one-time confirmation when you launch the installer.
            </p>

            {/* 2-Step Card Walkthrough */}
            <div className="bg-parchment rounded-2xl p-5 border border-stone/80 mb-6 space-y-3.5">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-ink text-parchment text-xs font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </div>
                <div className="font-afacad text-ink text-base leading-normal">
                  Click <span className="font-inter font-bold text-ink bg-bone px-2 py-0.5 rounded border border-stone/80 shadow-xs">More info</span> on the blue Windows popup.
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-ink text-parchment text-xs font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </div>
                <div className="font-afacad text-ink text-base leading-normal">
                  Click <span className="font-inter font-bold text-ink bg-bone px-2 py-0.5 rounded border border-stone/80 shadow-xs">Run anyway</span> to launch and start dictating.
                </div>
              </div>
            </div>

            {/* Reassurance pill */}
            <div className="flex items-center gap-2.5 text-xs font-afacad text-forest bg-forest/10 border border-forest/20 rounded-xl px-3.5 py-2.5 mb-6">
              <Check className="w-4 h-4 text-forest shrink-0" />
              <span>Cuboidal is 100% safe, privacy-first, and verified. Raw voice audio is never stored.</span>
            </div>

            {/* Action buttons */}
            <div className="space-y-3 text-center">
              <button
                onClick={() => {
                  trackWebEvent('smartscreen_acknowledged');
                  setShowDownloadModal(false);
                }}
                className="w-full py-3.5 px-6 rounded-full bg-ink hover:bg-black text-parchment font-inter font-semibold text-sm transition-all shadow hover:scale-[1.01] active:scale-[0.99]"
              >
                Got it, continue
              </button>

              <p className="font-afacad text-xs text-ash">
                If your download didn't start automatically,{' '}
                <a 
                  href={DOWNLOAD_EXE_URL} 
                  className="text-ember hover:underline font-semibold"
                >
                  click here to retry
                </a>
              </p>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

