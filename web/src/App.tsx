import React, { useState, useEffect } from 'react';
import { 
  Download, 
  Sparkles, 
  Check, 
  ChevronDown, 
  ArrowRight, 
  ExternalLink,
  Laptop,
  Play,
  ArrowUpRight,
  MessageSquare,
  Mail,
  FileText,
  Bookmark,
  Globe,
  CornerDownLeft
} from 'lucide-react';

const DOWNLOAD_EXE_URL = 'https://github.com/HiMoh57/cuboidal-releases/releases/download/v1.0.2/Cuboidal-Setup-1.0.2.exe';
const GITHUB_REPO_URL = 'https://github.com/HiMoh57/cuboidal-releases';

export default function App() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activeCardTab, setActiveCardTab] = useState<number>(0);
  const [dockBarHeights, setDockBarHeights] = useState<number[]>([6, 12, 18, 22, 16, 10, 14, 8, 4]);

  // Animate acoustic bars for the Obsidian Pill dock in the hero & features
  useEffect(() => {
    const interval = setInterval(() => {
      setDockBarHeights([
        Math.floor(Math.random() * 14) + 4,
        Math.floor(Math.random() * 20) + 6,
        Math.floor(Math.random() * 24) + 6,
        Math.floor(Math.random() * 26) + 8,
        Math.floor(Math.random() * 28) + 8,
        Math.floor(Math.random() * 26) + 8,
        Math.floor(Math.random() * 20) + 6,
        Math.floor(Math.random() * 14) + 4,
        Math.floor(Math.random() * 10) + 4,
      ]);
    }, 90);
    return () => clearInterval(interval);
  }, []);

  const faqs = [
    {
      q: "Who would this benefit?",
      a: "Anyone who types extensively: software engineers drafting PRs and documentation, founders composing customer replies, writers capturing raw thoughts, and multilingual communicators who naturally mix Hindi, English, and Hinglish. Cuboidal cuts typing latency to zero."
    },
    {
      q: "Can it understand how I speak?",
      a: "Yes. Powered by Sarvam Saaras:v4 and Groq Qwen, Cuboidal natively understands nuanced accents, rapid colloquial phrases, and code-mixed speech (e.g. 'yaar please check karlo PR merge kardi hai'). It automatically strips filler sounds (uh, umm, basically) and delivers clean, punctuated prose."
    },
    {
      q: "What happens to my voice data?",
      a: "Your privacy is paramount. Voice audio is processed in memory through encrypted HTTPS connections directly to your dedicated Central India cluster, transcribed, and immediately discarded. We never sell, train, or store raw microphone recordings."
    },
    {
      q: "Will you support more languages?",
      a: "Cuboidal currently supports English, Hindi, Hinglish, and Marathi with best-in-class neural precision. Support for Tamil, Telugu, Bengali, Gujarati, and Kannada is actively being benchmarked for the upcoming v1.1 release."
    }
  ];

  return (
    <div className="min-h-screen bg-white text-[#0d0d0d] font-inter antialiased selection:bg-[#6d1f93] selection:text-white">
      
      {/* ============================================================== */}
      {/* 1. HERO SECTION WITH ATMOSPHERIC COZY DESK BACKGROUND          */}
      {/* ============================================================== */}
      <section className="relative min-h-[640px] md:min-h-[720px] bg-[#0c140e] text-white overflow-hidden flex flex-col justify-between">
        
        {/* Background Atmosphere Image with Cinematic Vignette Overlay */}
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-45 mix-blend-luminosity scale-105"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?auto=format&fit=crop&w=2200&q=85')`
          }}
        />
        {/* Warm Golden Lamp Glow & Dark Radial Gradient Vignette */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#08120b] via-[#08120b]/85 to-[#08120b]/40" />
        <div className="absolute top-0 right-1/4 w-[480px] h-[480px] bg-[#f59e0b]/15 rounded-full blur-[140px] pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-[600px] h-[400px] bg-[#10b981]/10 rounded-full blur-[160px] pointer-events-none" />

        {/* 1.1 TOP NAVIGATION BAR */}
        <nav className="relative z-20 max-w-7xl mx-auto w-full px-6 lg:px-10 h-20 flex items-center justify-between">
          
          {/* Brand Logo */}
          <a href="#" className="flex items-center gap-2.5 group">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#8a2be2] to-[#6d1f93] flex items-center justify-center shadow-md shadow-purple-900/40 group-hover:scale-105 transition-transform">
              <span className="font-agdasima text-white font-bold text-lg leading-none">C</span>
            </div>
            <span className="font-agdasima text-xl font-bold tracking-tight text-white leading-none">
              Cuboidal
            </span>
          </a>

          {/* Center Nav Links */}
          <div className="hidden md:flex items-center gap-8 text-xs font-medium text-neutral-300">
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">How it works</a>
            <a href="#plans" className="hover:text-white transition-colors">Plans</a>
          </div>

          {/* Right Action: Lime Pill Download Button */}
          <div className="flex items-center gap-3">
            <a
              href={DOWNLOAD_EXE_URL}
              download
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#d7f06d] hover:bg-[#c9e45e] text-[#0d2a1c] font-semibold text-xs transition-all shadow-md active:scale-98 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#0d2a1c]" />
              <span>Download for Windows (11)</span>
            </a>
          </div>
        </nav>

        {/* 1.2 HERO CONTENT & FLOATING OBSIDIAN PILL DOCK */}
        <div className="relative z-10 max-w-7xl mx-auto w-full px-6 lg:px-10 py-12 md:py-20 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          {/* Left Hero Column */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Audio first kicker badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] text-[#bbf7d0] font-afacad">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4ade80] animate-pulse" />
              <span>Audio first typing. And more too.</span>
            </div>

            {/* Main Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08]">
              Cuboidal. Your words, <br />
              <span className="font-editorial italic font-normal text-[#e8f5e9]">
                Your Voice.
              </span>
            </h1>

            {/* Subtitle */}
            <p className="font-afacad text-base sm:text-lg text-neutral-300 max-w-xl leading-relaxed">
              Turn your thoughts into beautifully crafted words. Just speak in your desired language, Cuboidal takes care of the rest.
            </p>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <a
                href={DOWNLOAD_EXE_URL}
                download
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-full bg-[#6d1f93] hover:bg-[#5b177c] text-white font-semibold text-xs shadow-lg shadow-purple-900/40 transition-all active:scale-98 cursor-pointer group"
              >
                <Laptop className="w-4 h-4 text-white" />
                <span>Download for Windows (11)</span>
              </a>

              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/20 text-white font-medium text-xs transition-all active:scale-98 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-white text-white" />
                <span>See how it works</span>
              </a>
            </div>

            {/* Microcopy note */}
            <div className="pt-2">
              <span className="text-[11px] text-neutral-400 font-afacad">
                Available on Windows 10 & 11 (64-bit) • Powered by Central India Azure Edge
              </span>
            </div>
          </div>

          {/* Right Hero Column: The Floating Obsidian Pill Dock */}
          <div className="lg:col-span-5 flex flex-col items-center justify-end relative h-full min-h-[220px] lg:min-h-[300px]">
            
            {/* The Floating Obsidian Pill with Harmonic Waveform */}
            <div className="relative group cursor-pointer animate-in fade-in duration-1000">
              
              {/* Pill Halo Glow */}
              <div className="absolute -inset-2 bg-gradient-to-r from-purple-500/20 to-emerald-500/20 rounded-full blur-xl opacity-60 group-hover:opacity-100 transition-opacity" />

              {/* Obsidian Pill Body (Strictly 36px Height, Pure Black) */}
              <div className="relative h-[36px] w-[110px] rounded-full bg-[#000000] border border-white/20 flex items-center justify-center px-3.5 shadow-2xl transition-all duration-300 group-hover:border-white/40">
                <div className="flex items-center gap-[2px] h-[22px]">
                  {dockBarHeights.map((h, i) => (
                    <div 
                      key={i} 
                      className="w-[2.5px] rounded-full bg-white transition-all duration-75"
                      style={{ height: `${h}px` }}
                    />
                  ))}
                </div>
              </div>

              {/* Ambient Label underneath */}
              <div className="text-center mt-3">
                <span className="text-[10px] font-mono tracking-widest uppercase text-white/50">
                  The Obsidian Pill
                </span>
              </div>
            </div>

          </div>

        </div>

      </section>


      {/* ============================================================== */}
      {/* 2. INTEGRATION RIBBON ("Works where you work")                  */}
      {/* ============================================================== */}
      <section className="bg-white border-b border-[#e4e4e7] py-6">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 flex flex-wrap items-center justify-between gap-6">
          
          <div className="text-xs font-semibold uppercase tracking-wider text-[#71717a] font-mono">
            Works where you work
          </div>

          <div className="flex flex-wrap items-center gap-8 md:gap-12 text-xs font-medium text-[#52525b]">
            
            <div className="flex items-center gap-2 group">
              <MessageSquare className="w-4 h-4 text-[#e01e5a] group-hover:scale-110 transition-transform" />
              <span className="font-semibold text-[#0d0d0d]">Slack</span>
            </div>

            <div className="flex items-center gap-2 group">
              <Mail className="w-4 h-4 text-[#ea4335] group-hover:scale-110 transition-transform" />
              <span className="font-semibold text-[#0d0d0d]">Gmail</span>
            </div>

            <div className="flex items-center gap-2 group">
              <Bookmark className="w-4 h-4 text-[#000000] group-hover:scale-110 transition-transform" />
              <span className="font-semibold text-[#0d0d0d]">Notion</span>
            </div>

            <div className="flex items-center gap-2 group">
              <FileText className="w-4 h-4 text-[#f59e0b] group-hover:scale-110 transition-transform" />
              <span className="font-semibold text-[#0d0d0d]">Notes</span>
            </div>

            <div className="flex items-center gap-2 group">
              <Globe className="w-4 h-4 text-[#6d1f93] group-hover:scale-110 transition-transform" />
              <span className="font-semibold text-[#0d0d0d]">Everywhere</span>
            </div>

          </div>

        </div>
      </section>


      {/* ============================================================== */}
      {/* 3. THREE-CARD SHOWCASE ("Your ideas move fast...")             */}
      {/* ============================================================== */}
      <section id="features" className="py-20 md:py-28 bg-[#fafafa]">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 space-y-14">
          
          {/* Section Header: 2 Columns */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end justify-between">
            <div className="md:col-span-7">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0d0d0d] leading-[1.15]">
                Your ideas move fast. <br />
                Your words should, too.
              </h2>
            </div>
            <div className="md:col-span-5 md:text-right">
              <p className="font-afacad text-sm md:text-base text-[#71717a] max-w-md ml-auto leading-relaxed">
                From quick thought to your next big idea. Cuboidal takes care of it effortlessly so you can focus on writing better.
              </p>
            </div>
          </div>

          {/* 3 Distinctly Tinted Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Card 1: Mint / Sage Tint */}
            <div className="bg-[#edf6f0] border border-[#d6ecdc] rounded-[24px] p-7 flex flex-col justify-between hover:shadow-md transition-all duration-300 group">
              
              {/* Graphic Mockup Box */}
              <div className="bg-white rounded-[16px] p-5 shadow-xs border border-[#e4e4e7]/70 min-h-[170px] flex flex-col justify-between relative overflow-hidden">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-[#71717a] uppercase tracking-wider">Document (Alt+Space)</span>
                    <span className="w-2 h-2 rounded-full bg-[#4ade80]" />
                  </div>
                  <p className="text-xs text-[#0d0d0d] font-afacad leading-relaxed pt-1">
                    "Deploy the updated backend to Central India Azure cluster and verify sub-100ms response time..."
                  </p>
                </div>

                {/* Floating Obsidian Pill Simulation */}
                <div className="flex items-center justify-center pt-3">
                  <div className="h-[28px] w-[86px] rounded-full bg-[#000000] flex items-center justify-center px-3 shadow-md">
                    <div className="flex items-center gap-[2px] h-[16px]">
                      {dockBarHeights.slice(0, 7).map((h, i) => (
                        <div 
                          key={i} 
                          className="w-[2px] rounded-full bg-white transition-all duration-75"
                          style={{ height: `${Math.min(14, h)}px` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Title & Copy */}
              <div className="pt-6 space-y-2">
                <h3 className="font-inter font-bold text-lg text-[#0d0d0d]">
                  Talk. Don't type.
                </h3>
                <p className="font-afacad text-xs text-[#52525b] leading-relaxed">
                  Your thoughts flow 3x faster than your hands can type. Dictate naturally with full nuance, tone, and slang in Hinglish, Hindi, English, and more.
                </p>
              </div>

              {/* Arrow Pill Button */}
              <div className="pt-5 flex justify-end">
                <div className="w-8 h-8 rounded-full bg-white border border-[#d6ecdc] flex items-center justify-center text-[#2d5a3c] shadow-xs group-hover:translate-x-1 transition-transform">
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>

            </div>

            {/* Card 2: Lavender / Purple Tint */}
            <div className="bg-[#f5eff9] border border-[#e8dcf0] rounded-[24px] p-7 flex flex-col justify-between hover:shadow-md transition-all duration-300 group">
              
              {/* Graphic Mockup Box */}
              <div className="bg-white rounded-[16px] p-5 shadow-xs border border-[#e4e4e7]/70 min-h-[170px] flex flex-col justify-between relative overflow-hidden">
                <div className="space-y-1.5">
                  <div className="inline-block px-2 py-0.5 rounded bg-purple-50 text-[10px] font-mono text-[#6d1f93] font-semibold">
                    The Edit Layer
                  </div>
                  <p className="text-xs text-[#71717a] font-afacad line-through">
                    "Hey bro check this whenever free"
                  </p>
                  <p className="text-xs text-[#0d0d0d] font-afacad font-medium">
                    "Please review the PR at your earliest convenience."
                  </p>
                </div>

                {/* Floating Transform Prompt */}
                <div className="bg-[#fcfaff] border border-[#6d1f93]/25 rounded-full px-3 py-1 flex items-center justify-between text-[11px] shadow-xs">
                  <span className="flex items-center gap-1.5 text-[#6d1f93] font-medium font-afacad">
                    <Sparkles className="w-3 h-3 text-[#6d1f93]" />
                    <span>Make it professional</span>
                  </span>
                  <Check className="w-3.5 h-3.5 text-[#6d1f93] stroke-[2.5]" />
                </div>
              </div>

              {/* Title & Copy */}
              <div className="pt-6 space-y-2">
                <h3 className="font-inter font-bold text-lg text-[#0d0d0d]">
                  Say what needs to change.
                </h3>
                <p className="font-afacad text-xs text-[#52525b] leading-relaxed">
                  Highlight any text. Tell Cuboidal what to fix or refine. It rewrites your words right into your document with flawless grammar or translates them on the fly.
                </p>
              </div>

              {/* Arrow Pill Button */}
              <div className="pt-5 flex justify-end">
                <div className="w-8 h-8 rounded-full bg-white border border-[#e8dcf0] flex items-center justify-center text-[#6d1f93] shadow-xs group-hover:translate-x-1 transition-transform">
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>

            </div>

            {/* Card 3: Warm Peach / Sand Tint */}
            <div className="bg-[#fdf2e9] border border-[#f5ded0] rounded-[24px] p-7 flex flex-col justify-between hover:shadow-md transition-all duration-300 group">
              
              {/* Graphic Mockup Box */}
              <div className="bg-white rounded-[16px] p-5 shadow-xs border border-[#e4e4e7]/70 min-h-[170px] flex flex-col justify-between relative overflow-hidden">
                <div className="space-y-2">
                  <span className="text-[10px] font-mono text-[#9c5123] uppercase tracking-wider font-semibold">
                    Structured Action Items
                  </span>
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center gap-2 text-xs font-afacad text-[#0d0d0d]">
                      <div className="w-3.5 h-3.5 rounded bg-emerald-100 flex items-center justify-center text-emerald-700">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </div>
                      <span>Deploy v1.0.2 to Central India</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-afacad text-[#0d0d0d]">
                      <div className="w-3.5 h-3.5 rounded bg-emerald-100 flex items-center justify-center text-emerald-700">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </div>
                      <span>Verify zero-latency audio pipe</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-afacad text-[#0d0d0d]">
                      <div className="w-3.5 h-3.5 rounded bg-neutral-100 flex items-center justify-center text-neutral-400">
                        <div className="w-1.5 h-1.5 rounded-full bg-neutral-300" />
                      </div>
                      <span>Onboard beta waitlist cohort</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Title & Copy */}
              <div className="pt-6 space-y-2">
                <h3 className="font-inter font-bold text-lg text-[#0d0d0d]">
                  Say it. Consider it done.
                </h3>
                <p className="font-afacad text-xs text-[#52525b] leading-relaxed">
                  Give your voice a higher purpose. Summarize long meetings, verbal brainstorms, or voice memos directly into clean bullet points in any app.
                </p>
              </div>

              {/* Arrow Pill Button */}
              <div className="pt-5 flex justify-end">
                <div className="w-8 h-8 rounded-full bg-white border border-[#f5ded0] flex items-center justify-center text-[#9c5123] shadow-xs group-hover:translate-x-1 transition-transform">
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>

            </div>

          </div>

        </div>
      </section>


      {/* ============================================================== */}
      {/* 4. HOTKEY HARDWARE SECTION ("A small key. A big shift.")       */}
      {/* ============================================================== */}
      <section id="how-it-works" className="py-20 md:py-28 bg-[#edf5ef] border-y border-[#d6ecdc]/70">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 space-y-16">
          
          {/* Top Row: Description & 3D Floating Keycap */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Copy */}
            <div className="lg:col-span-7 space-y-5">
              <span className="text-xs font-mono font-semibold uppercase tracking-wider text-emerald-800">
                MEET YOUR NEW HOTKEY
              </span>

              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0d0d0d] leading-[1.12]">
                A small key. <br />
                <span className="font-editorial italic font-normal text-emerald-900">
                  A big shift.
                </span>
              </h2>

              <p className="font-afacad text-base sm:text-lg text-[#52525b] max-w-lg leading-relaxed">
                No special hardware. No complicated setups. Just a single key combo that works instantly across every single Windows application.
              </p>

              <div className="pt-2">
                <a
                  href="#plans"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white border border-[#d6ecdc] text-xs font-semibold text-[#0d0d0d] hover:bg-neutral-50 shadow-xs transition-all active:scale-98"
                >
                  <span>See the hotkey in action</span>
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-700" />
                </a>
              </div>
            </div>

            {/* Right: Floating 3D Keycap Graphic */}
            <div className="lg:col-span-5 flex items-center justify-center">
              <div className="relative group">
                
                {/* Keycap Glow Aura */}
                <div className="absolute -inset-4 bg-emerald-200/50 rounded-full blur-2xl opacity-70 group-hover:opacity-100 transition-opacity" />

                {/* 3D Realistic Keycap Card */}
                <div className="relative w-44 h-44 rounded-[28px] bg-gradient-to-b from-white to-neutral-100 border border-white/80 shadow-[0_20px_40px_rgba(0,0,0,0.08),0_4px_12px_rgba(0,0,0,0.05),inset_0_-4px_6px_rgba(0,0,0,0.06)] flex flex-col items-center justify-center p-6 transition-transform group-hover:scale-105 duration-300">
                  
                  {/* Key engraving */}
                  <div className="flex flex-col items-center justify-center space-y-1">
                    <span className="font-mono font-bold text-2xl tracking-tight text-[#0d0d0d]">
                      Alt + Space
                    </span>
                    <span className="text-[10px] font-mono text-[#71717a] uppercase tracking-wider">
                      Universal Trigger
                    </span>
                  </div>

                  {/* Sleek Floating Cursor */}
                  <div className="absolute bottom-4 right-4 translate-x-2 translate-y-2">
                    <svg className="w-7 h-7 text-[#0d0d0d] drop-shadow-md" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M3 3l7 18 3-7 7-3L3 3z" />
                    </svg>
                  </div>
                </div>

              </div>
            </div>

          </div>

          {/* Bottom Row: 3 Step Numbered Guide */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-6 border-t border-[#d6ecdc]">
            
            <div className="space-y-2">
              <div className="font-mono text-sm font-bold text-emerald-800">
                01
              </div>
              <h4 className="font-inter font-bold text-base text-[#0d0d0d]">
                Pick a key
              </h4>
              <p className="font-afacad text-xs text-[#52525b] leading-relaxed">
                Choose your preferred global shortcut in Settings. Alt+Space is default, but F8 or any key combination works natively.
              </p>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-sm font-bold text-emerald-800">
                02
              </div>
              <h4 className="font-inter font-bold text-base text-[#0d0d0d]">
                Say your thing
              </h4>
              <p className="font-afacad text-xs text-[#52525b] leading-relaxed">
                Speak naturally without robotic pauses or cadence. Hindi, English, Hinglish, Marathi—Cuboidal understands code-switching seamlessly.
              </p>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-sm font-bold text-emerald-800">
                03
              </div>
              <h4 className="font-inter font-bold text-base text-[#0d0d0d]">
                Let it flow
              </h4>
              <p className="font-afacad text-xs text-[#52525b] leading-relaxed">
                Text appears at your active cursor in milliseconds with native Win32 non-stealing focus retention.
              </p>
            </div>

          </div>

        </div>
      </section>


      {/* ============================================================== */}
      {/* 5. PRICING & PLANS ("Find your flow.")                         */}
      {/* ============================================================== */}
      <section id="plans" className="py-20 md:py-28 bg-white">
        <div className="max-w-5xl mx-auto px-6 lg:px-10 space-y-14">
          
          {/* Section Header */}
          <div className="text-center space-y-3 max-w-xl mx-auto">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#71717a]">
              A PLAN MADE FOR HOW YOU WORK BEST
            </span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0d0d0d]">
              Find your flow.
            </h2>
            <p className="font-afacad text-sm md:text-base text-[#71717a]">
              A specially designed tier for you and those who are on the run.
            </p>
          </div>

          {/* 2 Plan Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
            
            {/* Card 1: Personal (Clean White) */}
            <div className="rounded-[24px] border border-[#e4e4e7] p-8 flex flex-col justify-between hover:shadow-lg transition-all duration-300">
              <div className="space-y-6">
                
                <div className="space-y-1">
                  <span className="text-[10px] font-mono font-semibold text-[#71717a] uppercase tracking-wider">
                    FREE FOR EARLY ACCESS
                  </span>
                  <h3 className="text-2xl font-bold text-[#0d0d0d]">Personal</h3>
                  <p className="text-xs font-afacad text-[#71717a]">One account with all everyday features.</p>
                </div>

                <div className="py-2">
                  <div className="text-3xl font-bold text-[#0d0d0d] tracking-tight">
                    Coming soon
                  </div>
                  <span className="text-[11px] text-[#71717a] font-afacad">Free during early beta period</span>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#f4f4f5]">
                  <div className="flex items-center gap-2.5 text-xs text-[#3f3f46]">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 stroke-[2.5]" />
                    <span>Full speech & multilingual dictation</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-[#3f3f46]">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 stroke-[2.5]" />
                    <span>Universal hotkey binding (Alt+Space)</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-[#3f3f46]">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 stroke-[2.5]" />
                    <span>Top priority memory availability</span>
                  </div>
                </div>

              </div>

              <div className="pt-8">
                <a
                  href={DOWNLOAD_EXE_URL}
                  download
                  className="w-full inline-flex items-center justify-between px-5 py-3 rounded-full border border-[#e4e4e7] text-xs font-semibold text-[#0d0d0d] hover:bg-neutral-50 transition-all shadow-xs"
                >
                  <span>Explore features</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#71717a]" />
                </a>
              </div>
            </div>

            {/* Card 2: Teams (Soft Green Tint - Featured) */}
            <div className="rounded-[24px] bg-[#dcefe3] border border-[#c1e2cc] p-8 flex flex-col justify-between hover:shadow-xl transition-all duration-300 relative">
              
              <div className="space-y-6">
                
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-semibold text-emerald-900 uppercase tracking-wider">
                    FEATURED TIER
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-800 text-white font-mono text-[9px] font-semibold uppercase tracking-wider">
                    Early Access
                  </span>
                </div>

                <div className="space-y-1">
                  <h3 className="text-2xl font-bold text-[#0d0d0d]">Teams</h3>
                  <p className="text-xs font-afacad text-emerald-900/80">Collaborate with custom team vocabulary.</p>
                </div>

                <div className="py-2">
                  <div className="text-3xl font-bold text-[#0d0d0d] tracking-tight">
                    Let's build it
                  </div>
                  <span className="text-[11px] text-emerald-900/80 font-afacad">Designed for fast-moving startups</span>
                </div>

                <div className="space-y-3 pt-2 border-t border-emerald-300/50">
                  <div className="flex items-center gap-2.5 text-xs text-[#0f3422] font-medium">
                    <Check className="w-4 h-4 text-emerald-800 shrink-0 stroke-[2.5]" />
                    <span>Everything in Personal</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-[#0f3422] font-medium">
                    <Check className="w-4 h-4 text-emerald-800 shrink-0 stroke-[2.5]" />
                    <span>Shared custom team vocabulary</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-[#0f3422] font-medium">
                    <Check className="w-4 h-4 text-emerald-800 shrink-0 stroke-[2.5]" />
                    <span>Dedicated low-latency Azure edge routing</span>
                  </div>
                </div>

              </div>

              <div className="pt-8">
                <a
                  href={DOWNLOAD_EXE_URL}
                  download
                  className="w-full inline-flex items-center justify-between px-5 py-3 rounded-full bg-[#0f3422] hover:bg-[#092216] text-xs font-semibold text-white transition-all shadow-md active:scale-98"
                >
                  <span>Explore features</span>
                  <ArrowRight className="w-3.5 h-3.5 text-white/80" />
                </a>
              </div>
            </div>

          </div>

          <div className="text-center pt-2">
            <p className="text-xs text-[#71717a] font-afacad">
              Need enterprise or custom deployment? Contact us for custom quotes.
            </p>
          </div>

        </div>
      </section>


      {/* ============================================================== */}
      {/* 6. FAQ SECTION ("Glad you asked.")                            */}
      {/* ============================================================== */}
      <section className="py-20 md:py-28 bg-white border-t border-[#e4e4e7]/70">
        <div className="max-w-5xl mx-auto px-6 lg:px-10">
          
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            
            {/* Left Header */}
            <div className="md:col-span-5 space-y-3">
              <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#71717a]">
                A FEW QUESTIONS & ANSWERS
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0d0d0d]">
                Glad you asked.
              </h2>
            </div>

            {/* Right Accordion */}
            <div className="md:col-span-7 divide-y divide-[#e4e4e7]">
              {faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={idx} className="py-5">
                    <button
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between text-left text-sm md:text-base font-semibold text-[#0d0d0d] hover:text-[#6d1f93] transition-colors cursor-pointer group"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown 
                        className={`w-4 h-4 text-[#71717a] transition-transform duration-200 group-hover:text-[#6d1f93] shrink-0 ml-4 ${
                          isOpen ? 'rotate-180' : ''
                        }`} 
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-3 text-xs md:text-sm text-[#52525b] font-afacad leading-relaxed animate-in fade-in duration-200">
                        {faq.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

          </div>

        </div>
      </section>


      {/* ============================================================== */}
      {/* 7. PRE-FOOTER CTA ("Your next great idea...")                  */}
      {/* ============================================================== */}
      <section className="bg-[#0c3822] text-white py-24 px-6 relative overflow-hidden text-center">
        
        {/* Ambient Waveform Radial Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[350px] bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none" />

        <div className="relative z-10 max-w-3xl mx-auto space-y-6">
          
          {/* Centered Acoustic Waveform Icon */}
          <div className="flex items-center justify-center gap-1 text-[#d4e976]">
            <span className="w-1 h-3 rounded-full bg-current" />
            <span className="w-1 h-5 rounded-full bg-current" />
            <span className="w-1 h-7 rounded-full bg-current" />
            <span className="w-1 h-4 rounded-full bg-current" />
            <span className="w-1 h-2 rounded-full bg-current" />
          </div>

          {/* Headline */}
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-white leading-tight">
            Your next great idea <br />
            starts with your voice.
          </h2>

          {/* Lime CTA Button */}
          <div className="pt-2">
            <a
              href={DOWNLOAD_EXE_URL}
              download
              className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-full bg-[#d4e976] hover:bg-[#c3d964] text-[#0a2717] font-semibold text-sm shadow-xl hover:scale-105 transition-all active:scale-98 cursor-pointer"
            >
              <span>Get started for free</span>
              <ArrowRight className="w-4 h-4 text-[#0a2717]" />
            </a>
          </div>

          {/* Subtext */}
          <p className="text-[11px] text-emerald-200/70 font-afacad pt-1">
            No credit card required. Free during beta.
          </p>

        </div>
      </section>


      {/* ============================================================== */}
      {/* 8. FOOTER                                                      */}
      {/* ============================================================== */}
      <footer className="bg-white border-t border-[#e4e4e7] py-8 px-6 lg:px-10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#71717a]">
          
          {/* Left Brand */}
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 rounded-md bg-[#0d0d0d] flex items-center justify-center">
              <span className="font-agdasima text-white font-bold text-sm">C</span>
            </div>
            <span className="font-agdasima text-base font-bold text-[#0d0d0d] tracking-tight">
              Cuboidal
            </span>
            <span className="text-[#a1a1aa]">•</span>
            <span className="text-[#71717a] font-afacad">
              A revolutionary way of communicating.
            </span>
          </div>

          {/* Right Links */}
          <div className="flex items-center gap-6 font-afacad">
            <a href="https://github.com/HiMoh57/cuboidal-releases" target="_blank" rel="noopener noreferrer" className="hover:text-[#0d0d0d] transition-colors">
              Release Notes (v1.0.2)
            </a>
            <a href="#" className="hover:text-[#0d0d0d] transition-colors">
              Privacy Policy
            </a>
            <a href="#" className="hover:text-[#0d0d0d] transition-colors">
              Documentation
            </a>
          </div>

        </div>
      </footer>

    </div>
  );
}
