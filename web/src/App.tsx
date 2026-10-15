import React, { useState, useEffect } from 'react';
import { 
  Download, 
  Sparkles, 
  Mic, 
  Layers, 
  Zap, 
  Shield, 
  Keyboard, 
  Check, 
  ChevronRight, 
  ChevronDown, 
  Copy, 
  ArrowRight, 
  Terminal, 
  Globe, 
  Monitor, 
  Volume2, 
  Star,
  ExternalLink,
  Laptop
} from 'lucide-react';

const DOWNLOAD_EXE_URL = 'https://github.com/HiMoh57/cuboidal-off/releases/download/v1.0.0/Cuboidal-Setup-1.0.0.exe';
const GITHUB_REPO_URL = 'https://github.com/HiMoh57/cuboidal-off';
const REMOTE_DASHBOARD_BANNER = 'https://vugowambqcrfqevnoyhl.supabase.co/storage/v1/object/public/app-assets/banners/dashboard_banner.webp';
const REMOTE_DICTIONARY_BANNER = 'https://vugowambqcrfqevnoyhl.supabase.co/storage/v1/object/public/app-assets/banners/dictionary_banner.webp';

type DockState = 'idle' | 'dictation' | 'edit' | 'processing' | 'success';

export default function App() {
  // Interactive Dock Simulator State
  const [activeDockState, setActiveDockState] = useState<DockState>('dictation');
  const [barHeights, setBarHeights] = useState<number[]>([6, 12, 18, 22, 16, 10, 14, 8, 4]);
  const [activeLangTab, setActiveLangTab] = useState<'english' | 'hinglish' | 'hindi' | 'marathi'>('hinglish');
  const [copiedCode, setCopiedCode] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Animate acoustic bars for the dock demo when in 'dictation' or 'edit' state
  useEffect(() => {
    if (activeDockState !== 'dictation' && activeDockState !== 'edit') return;
    const interval = setInterval(() => {
      setBarHeights([
        Math.floor(Math.random() * 16) + 4,
        Math.floor(Math.random() * 22) + 6,
        Math.floor(Math.random() * 26) + 6,
        Math.floor(Math.random() * 28) + 8,
        Math.floor(Math.random() * 30) + 8,
        Math.floor(Math.random() * 28) + 8,
        Math.floor(Math.random() * 22) + 6,
        Math.floor(Math.random() * 16) + 4,
        Math.floor(Math.random() * 10) + 4,
      ]);
    }, 90);
    return () => clearInterval(interval);
  }, [activeDockState]);

  const copyInstallCommand = () => {
    navigator.clipboard.writeText('git clone https://github.com/HiMoh57/cuboidal-off.git');
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const faqs = [
    {
      q: "Does Cuboidal work in any Windows application?",
      a: "Yes. Cuboidal uses native Win32 input injection via virtual keyboard drivers. Whether you are typing in Microsoft Word, Google Docs, Slack, VS Code, Discord, or WhatsApp Desktop, text appears instantly at your blinking cursor without switching windows."
    },
    {
      q: "What does 'non-stealing focus' mean?",
      a: "Most voice apps steal your active window focus when you press their shortcut, which drops your cursor from where you were typing. The Obsidian Pill dock uses native Win32 WS_EX_NOACTIVATE and SW_SHOWNOACTIVATE flags. You can speak, dictate, and trigger rewrites without ever losing your caret."
    },
    {
      q: "How does The Edit Layer work?",
      a: "Simply select/highlight any text on your screen and press Alt+Space. Say what you want done—such as 'make this professional', 'translate to Hindi', or 'fix grammar'—and Cuboidal analyzes the selected text and replaces it directly in place."
    },
    {
      q: "Can I customize the global hotkey?",
      a: "Yes! While Alt+Space is the default, the companion dashboard includes a live interactive hotkey recorder. You can change your trigger key to F8, Ctrl+Shift+D, or any combination without restarting the application."
    },
    {
      q: "Which languages and dialects are supported?",
      a: "Cuboidal is natively powered by Sarvam AI and Groq Qwen, offering world-class support for English, Hindi, Hinglish (code-mixed Hindi/English), and Marathi, with automatic filler word stripping."
    },
    {
      q: "How do I install Cuboidal on Windows?",
      a: "Download the standalone Cuboidal-Setup-1.0.0.exe installer. Run the installer, and Cuboidal will launch minimized to your taskbar tray ready to use."
    }
  ];

  const voiceExamples = {
    english: {
      spoken: "uhh so basically we need to update the docker image and then deploy it to the railway server by tonight",
      cleaned: "We need to update the Docker container and deploy it to the Railway production cluster tonight.",
      editPrompt: "Make this concise for Slack",
      edited: "Deploying updated Docker build to Railway tonight."
    },
    hinglish: {
      spoken: "yaar please check karlo pull request maine merge kardi hai and backend container run ho raha hai",
      cleaned: "Please check the pull request. I have merged the changes and the backend container is actively running.",
      editPrompt: "Convert to formal executive update",
      edited: "The pull request has been merged and backend container verification is complete."
    },
    hindi: {
      spoken: "कृपया आज शाम तक यह रिपोर्ट पूरी कर लें और टीम को ईमेल भेज दें",
      cleaned: "कृपया आज शाम तक यह रिपोर्ट पूरी कर लें और टीम को ईमेल भेज दें।",
      editPrompt: "Translate to English",
      edited: "Please complete this report by this evening and dispatch the email to the team."
    },
    marathi: {
      spoken: "कृपया नवीन प्रकल्प अहवाल आज संध्याकाळपर्यंत पूर्ण करा",
      cleaned: "कृपया नवीन प्रकल्प अहवाल आज संध्याकाळपर्यंत पूर्ण करा.",
      editPrompt: "Translate to English",
      edited: "Please complete the new project report by this evening."
    }
  };

  return (
    <div className="min-h-screen bg-[#f4faff] text-[#0d0d0d] font-inter selection:bg-[#6d1f93] selection:text-white">

      {/* ============================================================== */}
      {/* 1. STICKY NAVBAR                                               */}
      {/* ============================================================== */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-[#f4faff]/85 border-b border-[#e4e4e7]/60 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Brand Logo */}
          <a href="#" className="flex items-center gap-3 group">
            <div className="w-8 h-8 rounded-lg bg-[#0d0d0d] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <span className="font-agdasima text-white font-bold text-xl tracking-tighter">C</span>
            </div>
            <div className="flex flex-col">
              <span className="font-agdasima text-xl font-bold tracking-tight text-[#0d0d0d] leading-none">
                CUBOIDAL
              </span>
              <span className="text-[9px] font-mono tracking-widest text-[#71717a] uppercase">
                The Obsidian Voice Layer
              </span>
            </div>
          </a>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-[#71717a]">
            <a href="#dock" className="hover:text-[#6d1f93] transition-colors">The Obsidian Pill</a>
            <a href="#features" className="hover:text-[#6d1f93] transition-colors">Universal Dictation</a>
            <a href="#edit-layer" className="hover:text-[#6d1f93] transition-colors">The Edit Layer</a>
            <a href="#dictionary" className="hover:text-[#6d1f93] transition-colors">Custom Vocabulary</a>
            <a href="#faq" className="hover:text-[#6d1f93] transition-colors">FAQ</a>
          </nav>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-3">
            <a 
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-medium text-[#3f3f46] hover:text-[#0d0d0d] hover:bg-white border border-[#e4e4e7] transition-all shadow-xs"
            >
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>GitHub</span>
            </a>

            <a
              href={DOWNLOAD_EXE_URL}
              download
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#6d1f93] hover:bg-[#5a187b] text-white text-xs font-semibold shadow-sm hover:shadow active:scale-98 transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download for Windows</span>
              <span className="hidden lg:inline text-[10px] px-1.5 py-0.5 rounded bg-white/20 font-mono">v1.0.0</span>
            </a>
          </div>

        </div>
      </header>

      {/* ============================================================== */}
      {/* 2. HERO SECTION                                                */}
      {/* ============================================================== */}
      <section className="relative pt-16 pb-20 overflow-hidden">
        {/* Subtle Ambient Brand Glows */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[650px] h-[350px] bg-gradient-to-tr from-[#6d1f93]/15 via-[#ee8434]/10 to-[#008dd5]/10 blur-3xl -z-10 rounded-full pointer-events-none" />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center space-y-7">
          
          {/* Announce Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#e4e4e7] shadow-xs text-xs font-medium text-[#3f3f46]">
            <span className="w-2 h-2 rounded-full bg-[#6d1f93] animate-pulse" />
            <span className="font-semibold text-[#0d0d0d]">Cuboidal V1.0 Released</span>
            <span className="text-[#a1a1aa]">•</span>
            <span className="text-[#6d1f93] font-semibold">Standalone Windows Installer Ready</span>
          </div>

          {/* Main Headline */}
          <div className="space-y-3">
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold font-inter tracking-tight text-[#0d0d0d] leading-[1.08]">
              Think at the speed of thought. <br />
              <span className="font-editorial italic font-normal text-[#6d1f93]">
                Speak in your voice.
              </span>
            </h1>

            <p className="max-w-2xl mx-auto text-base sm:text-lg text-[#52525b] font-afacad leading-relaxed pt-2">
              The ultra-minimalist, focus-preserving voice operating layer for Windows.
              Universal multilingual dictation, in-place AI text rewrites, and 0ms focus loss across any application.
            </p>
          </div>

          {/* Call to Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <a
              href={DOWNLOAD_EXE_URL}
              download
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-7 py-3.5 rounded-[12px] bg-[#0d0d0d] hover:bg-neutral-800 text-white font-medium text-sm shadow-md hover:shadow-lg transition-all active:scale-98 cursor-pointer group"
            >
              <Monitor className="w-4 h-4 text-[#ee8434]" />
              <div className="text-left">
                <div className="font-semibold text-sm">Download for Windows</div>
                <div className="text-[10px] text-neutral-400 font-mono">Cuboidal-Setup-1.0.0.exe (90 MB)</div>
              </div>
              <Download className="w-4 h-4 text-white/80 group-hover:translate-y-0.5 transition-transform ml-2" />
            </a>

            <button
              onClick={copyInstallCommand}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-[12px] bg-white border border-[#e4e4e7] hover:border-[#6d1f93]/40 text-[#0d0d0d] font-mono text-xs shadow-xs hover:bg-neutral-50 transition-all cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5 text-[#6d1f93]" />
              <span>git clone cuboidal-off</span>
              {copiedCode ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#a1a1aa]" />
              )}
            </button>
          </div>

          {/* Hotkey Indicator Badge */}
          <div className="inline-flex items-center gap-2 text-xs text-[#71717a] font-afacad pt-1">
            <span>Global Trigger Hotkey:</span>
            <kbd className="px-2 py-0.5 rounded-[6px] bg-white border border-[#e4e4e7] text-[#0d0d0d] font-mono font-semibold text-[11px] shadow-xs">
              Alt + Space
            </kbd>
            <span className="text-[11px] text-[#a1a1aa]">(Customizable to any key in Settings)</span>
          </div>

        </div>
      </section>

      {/* ============================================================== */}
      {/* 3. INTERACTIVE OBSIDIAN PILL DOCK PLAYGROUND                   */}
      {/* ============================================================== */}
      <section id="dock" className="py-16 bg-white border-y border-[#e4e4e7]/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          
          <div className="text-center max-w-2xl mx-auto space-y-2 mb-10">
            <div className="text-xs font-mono font-semibold uppercase tracking-widest text-[#6d1f93]">
              The Core Signature Element
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold font-inter tracking-tight text-[#0d0d0d]">
              The Obsidian Pill
            </h2>
            <p className="text-sm text-[#71717a] font-afacad">
              An unobtrusive 36px floating capsule designed to preserve your deepest focus. Fluidly morphs across 5 states without stealing keyboard focus from your active apps.
            </p>
          </div>

          {/* Interactive State Selector Tabs */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
            {(['idle', 'dictation', 'edit', 'processing', 'success'] as DockState[]).map((state) => (
              <button
                key={state}
                onClick={() => setActiveDockState(state)}
                className={`px-3.5 py-1.5 rounded-[10px] text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                  activeDockState === state
                    ? 'bg-[#0d0d0d] text-white shadow-xs'
                    : 'bg-neutral-100 text-[#71717a] hover:bg-neutral-200 hover:text-[#0d0d0d]'
                }`}
              >
                {state === 'idle' && '1. Idle Dot'}
                {state === 'dictation' && '2. Dictation Waveform'}
                {state === 'edit' && '3. The Edit Layer'}
                {state === 'processing' && '4. Processing'}
                {state === 'success' && '5. Success Checked'}
              </button>
            ))}
          </div>

          {/* Desktop Preview Canvas */}
          <div className="relative rounded-[20px] bg-gradient-to-b from-[#141416] to-[#0a0a0c] p-8 sm:p-14 text-white overflow-hidden shadow-2xl border border-white/10 flex flex-col items-center justify-center min-h-[320px]">
            
            {/* Desktop Mockup Grid Background */}
            <div className="absolute inset-0 bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

            {/* The Actual Obsidian Pill Dock Component Simulation */}
            <div className="relative z-10 transition-all duration-300 ease-out">
              {/* Dynamic Width & State Based Rendering */}
              <div 
                className={`h-[36px] bg-[#000000] rounded-full flex items-center justify-center px-3 shadow-2xl border border-white/15 transition-all duration-300 ease-out select-none ${
                  activeDockState === 'idle' ? 'w-[72px]' :
                  activeDockState === 'dictation' ? 'w-[98px]' :
                  activeDockState === 'edit' ? 'w-[122px]' :
                  activeDockState === 'processing' ? 'w-[72px]' : 'w-[72px]'
                }`}
              >
                {/* 1. IDLE STATE: Breathing Core Dot */}
                {activeDockState === 'idle' && (
                  <div className="w-2.5 h-2.5 rounded-full bg-violet-400 animate-pulse shadow-[0_0_8px_rgba(167,139,250,0.8)]" />
                )}

                {/* 2. DICTATION STATE: 9 Harmonic Acoustic Bars */}
                {activeDockState === 'dictation' && (
                  <div className="flex items-center gap-[3px] h-full justify-center">
                    {barHeights.map((h, i) => (
                      <span
                        key={i}
                        className="w-[2.5px] rounded-full bg-white transition-all duration-75"
                        style={{ height: `${h}px` }}
                      />
                    ))}
                  </div>
                )}

                {/* 3. EDIT LAYER STATE: Sparkles + Mini Waveform */}
                {activeDockState === 'edit' && (
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                    <div className="flex items-center gap-[2.5px]">
                      {barHeights.slice(0, 6).map((h, i) => (
                        <span
                          key={i}
                          className="w-[2px] rounded-full bg-amber-200 transition-all duration-75"
                          style={{ height: `${Math.min(h, 18)}px` }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* 4. PROCESSING STATE: Minimal Spinner */}
                {activeDockState === 'processing' && (
                  <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                )}

                {/* 5. SUCCESS STATE: Emerald Checkmark */}
                {activeDockState === 'success' && (
                  <Check className="w-4 h-4 text-emerald-400 animate-in zoom-in-75 duration-200" />
                )}
              </div>
            </div>

            {/* Explanatory Caption */}
            <div className="mt-8 text-center text-xs font-mono text-neutral-400 space-y-1">
              <div className="text-white font-semibold">
                {activeDockState === 'idle' && 'STATE 1: IDLE SLEEP • Passive breathing dot waiting for Alt+Space'}
                {activeDockState === 'dictation' && 'STATE 2: UNIVERSAL DICTATION • Real-time RMS harmonic audio waveform'}
                {activeDockState === 'edit' && 'STATE 3: THE EDIT LAYER • Spoken AI rewrite on highlighted text'}
                {activeDockState === 'processing' && 'STATE 4: PROCESSING • Fast neural LLM structuring (<800ms)'}
                {activeDockState === 'success' && 'STATE 5: SUCCESS • Injected directly at cursor via Win32 Ctrl+V'}
              </div>
              <div className="text-[11px] text-neutral-500">
                Fixed 36px Height • Pure #000000 Obsidian • Native Windows Zero-Activation Flag
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* ============================================================== */}
      {/* 4. LIVE MULTILINGUAL DICTATION & EDIT DEMO                     */}
      {/* ============================================================== */}
      <section id="features" className="py-20 max-w-6xl mx-auto px-4 sm:px-6">
        
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-12">
          <div className="text-xs font-mono font-semibold uppercase tracking-widest text-[#ee8434]">
            Multilingual Neural STT & LLM
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold font-inter tracking-tight text-[#0d0d0d]">
            Speak naturally. Cuboidal formats flawlessly.
          </h2>
          <p className="text-base text-[#71717a] font-afacad">
            Powered by Sarvam AI Saaras:v4 and Groq Qwen. Speak with pauses, filler sounds, or code-mixed vernacular—Cuboidal produces publishable prose.
          </p>
        </div>

        {/* Language Tabs */}
        <div className="flex justify-center gap-2 mb-8">
          {(['hinglish', 'english', 'hindi', 'marathi'] as const).map((lang) => (
            <button
              key={lang}
              onClick={() => setActiveLangTab(lang)}
              className={`px-4 py-2 rounded-[10px] text-xs font-semibold capitalize transition-all cursor-pointer ${
                activeLangTab === lang
                  ? 'bg-[#6d1f93] text-white shadow-xs'
                  : 'bg-white border border-[#e4e4e7] text-[#71717a] hover:text-[#0d0d0d]'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>

        {/* Before vs After Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Card 1: What You Speak */}
          <div className="rounded-[20px] bg-white border border-[#e4e4e7] p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-[#e4e4e7] pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#71717a]">
                <Mic className="w-4 h-4 text-[#ee8434]" />
                <span>WHAT YOU SAY (RAW VOICE)</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-neutral-100 text-[#71717a]">
                Speech-to-Text
              </span>
            </div>

            <div className="p-4 rounded-[12px] bg-neutral-50 border border-neutral-100 text-sm font-afacad text-[#52525b] italic min-h-[90px]">
              "{voiceExamples[activeLangTab].spoken}"
            </div>

            <div className="text-xs text-[#a1a1aa] flex items-center gap-1.5 font-afacad">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>Strips filler words ("uhh", "yaar", "basically"), detects punctuation, and capitalizes automatically.</span>
            </div>
          </div>

          {/* Card 2: What Appears at Cursor */}
          <div className="rounded-[20px] bg-white border border-[#6d1f93]/30 p-6 shadow-md space-y-4 ring-1 ring-[#6d1f93]/10">
            <div className="flex items-center justify-between border-b border-[#e4e4e7] pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#6d1f93]">
                <Keyboard className="w-4 h-4 text-[#6d1f93]" />
                <span>WHAT CUBOIDAL TYPES AT YOUR CURSOR</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#6d1f93]/10 text-[#6d1f93] font-semibold">
                Instant Win32 Injection
              </span>
            </div>

            <div className="p-4 rounded-[12px] bg-[#fcf9ff] border border-[#6d1f93]/20 text-sm font-inter text-[#0d0d0d] font-medium min-h-[90px]">
              {voiceExamples[activeLangTab].cleaned}
            </div>

            <div className="text-xs text-[#71717a] flex items-center justify-between font-afacad">
              <span className="text-emerald-700 font-semibold">✓ Injected in &lt; 850ms</span>
              <span className="text-[11px] font-mono text-[#a1a1aa]">0ms focus stealing</span>
            </div>
          </div>

        </div>

      </section>

      {/* ============================================================== */}
      {/* 5. THE EDIT LAYER                                              */}
      {/* ============================================================== */}
      <section id="edit-layer" className="py-20 bg-gradient-to-b from-white to-[#f4faff] border-t border-[#e4e4e7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Copy */}
            <div className="lg:col-span-5 space-y-6">
              <div className="text-xs font-mono font-semibold uppercase tracking-widest text-[#6d1f93]">
                The Edit Layer
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold font-inter tracking-tight text-[#0d0d0d] leading-tight">
                Highlight text. <br />
                <span className="font-editorial italic font-normal text-[#6d1f93]">
                  Speak your change.
                </span>
              </h2>
              <p className="text-sm sm:text-base text-[#52525b] font-afacad leading-relaxed">
                No need to copy, switch to ChatGPT in your browser, paste, prompt, copy again, and switch back.
              </p>
              <div className="space-y-3 font-afacad text-sm text-[#3f3f46]">
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#6d1f93] text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">1</span>
                  <span>Highlight any text in any document or conversation</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#6d1f93] text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">2</span>
                  <span>Press <kbd className="px-1.5 py-0.5 bg-neutral-100 border text-[11px] font-mono rounded">Alt+Space</kbd> and speak ("Make this concise", "Translate to Marathi")</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#6d1f93] text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">3</span>
                  <span>Cuboidal immediately transforms and replaces your selection in place</span>
                </div>
              </div>
            </div>

            {/* Right Interactive Mockup */}
            <div className="lg:col-span-7 rounded-[20px] bg-white border border-[#e4e4e7] p-7 shadow-lg space-y-5">
              <div className="flex items-center justify-between text-xs border-b border-[#e4e4e7] pb-3">
                <span className="font-semibold text-[#0d0d0d]">Live Transformation Simulator</span>
                <span className="text-[#6d1f93] font-mono text-[11px]">Prompt: "{voiceExamples[activeLangTab].editPrompt}"</span>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-mono text-[#71717a] uppercase">Original Selection:</div>
                <div className="p-3.5 rounded-[10px] bg-neutral-100 text-xs text-[#52525b] font-inter border border-neutral-200">
                  {voiceExamples[activeLangTab].cleaned}
                </div>
              </div>

              <div className="flex items-center justify-center py-1">
                <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#6d1f93]/10 text-[#6d1f93] text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>The Edit Layer transforms in-place</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-mono text-emerald-700 uppercase font-semibold">In-Place Replacement:</div>
                <div className="p-3.5 rounded-[10px] bg-emerald-50 text-xs text-emerald-950 font-inter font-medium border border-emerald-200">
                  {voiceExamples[activeLangTab].edited}
                </div>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* ============================================================== */}
      {/* 6. PERSONAL DICTIONARY & COMPANION DASHBOARD                   */}
      {/* ============================================================== */}
      <section id="dictionary" className="py-20 max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-12">
          <div className="text-xs font-mono font-semibold uppercase tracking-widest text-[#008dd5]">
            Custom Vocabulary Engine
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold font-inter tracking-tight text-[#0d0d0d]">
            Cuboidal writes the way you do.
          </h2>
          <p className="text-base text-[#71717a] font-afacad">
            Add internal company acronyms, client names, technical terminology, and specialized jargon. Cuboidal injects your vocabulary dynamically into the AI prompts.
          </p>
        </div>

        {/* Dashboard Banner Showcase */}
        <div className="rounded-[20px] bg-white border border-[#e4e4e7] p-4 sm:p-6 shadow-xl overflow-hidden">
          <img 
            src={REMOTE_DICTIONARY_BANNER} 
            alt="Cuboidal Custom Dictionary"
            className="w-full h-auto rounded-[12px] border border-[#e4e4e7]"
          />
        </div>
      </section>

      {/* ============================================================== */}
      {/* 7. PRODUCTIVITY METRICS                                        */}
      {/* ============================================================== */}
      <section className="py-16 bg-[#0d0d0d] text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            
            <div className="space-y-1">
              <div className="text-4xl sm:text-5xl font-extrabold font-inter text-[#ee8434]">73%</div>
              <div className="text-xs text-neutral-400 font-afacad">Time Saved on Drafting</div>
            </div>

            <div className="space-y-1">
              <div className="text-4xl sm:text-5xl font-extrabold font-inter text-white">3.2x</div>
              <div className="text-xs text-neutral-400 font-afacad">Faster than Keyboard Typing</div>
            </div>

            <div className="space-y-1">
              <div className="text-4xl sm:text-5xl font-extrabold font-inter text-[#008dd5]">0ms</div>
              <div className="text-xs text-neutral-400 font-afacad">Windows Focus Interruption</div>
            </div>

            <div className="space-y-1">
              <div className="text-4xl sm:text-5xl font-extrabold font-inter text-[#a855f7]">4+</div>
              <div className="text-xs text-neutral-400 font-afacad">Languages & Vernacular Dialects</div>
            </div>

          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* 8. PIONEER EARLY ACCESS OFFER                                  */}
      {/* ============================================================== */}
      <section className="py-20 max-w-4xl mx-auto px-4 sm:px-6">
        <div className="rounded-[20px] bg-gradient-to-tr from-[#6d1f93] to-[#481263] text-white p-8 sm:p-12 shadow-2xl relative overflow-hidden text-center space-y-6">
          
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-medium backdrop-blur-xs">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Pioneer Early Adopter Tier</span>
          </div>

          <div className="space-y-2">
            <h2 className="text-3xl sm:text-4xl font-bold font-inter tracking-tight">
              Get Pro Access Free for the First 100 Pioneers
            </h2>
            <p className="max-w-xl mx-auto text-sm sm:text-base text-white/80 font-afacad leading-relaxed">
              Every free account comes with 2,000 words per month. Early pioneers who download today receive a welcome code for full lifetime access.
            </p>
          </div>

          <div className="pt-2">
            <a
              href={DOWNLOAD_EXE_URL}
              download
              className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-[12px] bg-white hover:bg-neutral-100 text-[#0d0d0d] font-bold text-sm shadow-lg hover:shadow-xl active:scale-98 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#6d1f93]" />
              <span>Download Cuboidal (Windows 64-bit)</span>
            </a>
          </div>

          <div className="text-xs text-white/60 font-mono">
            No credit card required • Instant NSIS installer setup • Windows 10 & 11
          </div>

        </div>
      </section>

      {/* ============================================================== */}
      {/* 9. FAQ ACCORDION                                               */}
      {/* ============================================================== */}
      <section id="faq" className="py-16 max-w-4xl mx-auto px-4 sm:px-6">
        
        <div className="text-center space-y-2 mb-12">
          <div className="text-xs font-mono font-semibold uppercase tracking-widest text-[#6d1f93]">
            Common Questions
          </div>
          <h2 className="text-3xl font-bold font-inter tracking-tight text-[#0d0d0d]">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div 
                key={index}
                className="rounded-[16px] bg-white border border-[#e4e4e7] overflow-hidden transition-all shadow-xs"
              >
                <button
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  className="w-full px-6 py-4 flex items-center justify-between text-left text-sm font-semibold text-[#0d0d0d] hover:bg-neutral-50 transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown className={`w-4 h-4 text-[#71717a] transition-transform duration-200 ${isOpen ? 'rotate-180 text-[#6d1f93]' : ''}`} />
                </button>
                {isOpen && (
                  <div className="px-6 pb-4 pt-1 text-xs sm:text-sm text-[#52525b] font-afacad leading-relaxed border-t border-[#f4f4f5]">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

      </section>

      {/* ============================================================== */}
      {/* 10. FOOTER                                                     */}
      {/* ============================================================== */}
      <footer className="border-t border-[#e4e4e7] bg-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6 text-xs text-[#71717a]">
          
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 rounded bg-[#0d0d0d] flex items-center justify-center text-white font-agdasima font-bold text-sm">
              C
            </div>
            <span className="font-semibold text-[#0d0d0d]">Cuboidal</span>
            <span>— The Obsidian Voice Layer for Windows</span>
          </div>

          <div className="flex items-center gap-6">
            <a href={GITHUB_REPO_URL} target="_blank" rel="noopener noreferrer" className="hover:text-[#6d1f93] transition-colors">
              GitHub Repository
            </a>
            <a href={DOWNLOAD_EXE_URL} download className="hover:text-[#6d1f93] transition-colors">
              Direct .exe Download
            </a>
            <span>© 2026 Cuboidal</span>
          </div>

        </div>
      </footer>

    </div>
  );
}
