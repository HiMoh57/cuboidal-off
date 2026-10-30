import React, { useState, useRef, useEffect } from 'react';
import { 
  Mic, 
  Square, 
  RotateCcw, 
  Copy, 
  Check, 
  Sparkles, 
  AlertCircle,
  Volume2,
  Zap,
  ArrowRight
} from 'lucide-react';

const ENGINE_DICTATE_URL = 'https://cuboidal-engine.delightfulrock-6ab3c6fd.centralindia.azurecontainerapps.io/dictate';

const SAMPLE_PROMPTS = [
  {
    title: 'Code-Mixed Hinglish',
    text: 'Aaj client demo hai aur team ready hai, so please sync before noon.',
    badge: 'Hinglish'
  },
  {
    title: 'Disfluency & Verbal Crutches',
    text: 'You know what, I like coffee, but like, you know, yesterday like I had tea.',
    badge: 'Smart Filter'
  },
  {
    title: 'Verbal Self-Correction',
    text: 'Send the quarterly invoice to Sneha actually wait send it to Rahul.',
    badge: 'Self-Correction'
  },
  {
    title: 'Daily Meeting Request',
    text: 'Kal ki marketing meeting reschedule kar do to Friday because I am travelling.',
    badge: 'Everyday Work'
  }
];

type RecordingState = 'idle' | 'recording' | 'processing' | 'completed' | 'error';

export default function VoicePlayground() {
  const [state, setState] = useState<RecordingState>('idle');
  const [recordDuration, setRecordDuration] = useState(0);
  const [resultText, setResultText] = useState('');
  const [rawText, setRawText] = useState('');
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [selectedPrompt, setSelectedPrompt] = useState<string | null>(null);
  const [audioLevels, setAudioLevels] = useState<number[]>(new Array(16).fill(10));

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Clean up audio context and timers on unmount
  useEffect(() => {
    return () => {
      stopTracksAndAudioContext();
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const stopTracksAndAudioContext = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
  };

  const startRecording = async () => {
    setErrorMessage('');
    setResultText('');
    setRawText('');
    setDurationMs(null);
    audioChunksRef.current = [];

    try {
      // 1. Request microphone permission
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        } 
      });
      streamRef.current = stream;

      // 2. Set up Web Audio Analyser for live equalizer visualization
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const audioCtx = new AudioCtx();
        audioContextRef.current = audioCtx;
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        analyserRef.current = analyser;

        const source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);

        const updateVisualizer = () => {
          if (!analyserRef.current) return;
          const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
          analyserRef.current.getByteFrequencyData(dataArray);

          // Sample 16 frequency bands
          const levels: number[] = [];
          const step = Math.max(1, Math.floor(dataArray.length / 16));
          for (let i = 0; i < 16; i++) {
            const val = dataArray[i * step] || 0;
            // Map 0-255 to percentage height (15% to 100%)
            const percent = Math.min(100, Math.max(15, (val / 255) * 100));
            levels.push(percent);
          }
          setAudioLevels(levels);
          animFrameRef.current = requestAnimationFrame(updateVisualizer);
        };
        updateVisualizer();
      } catch (audioErr) {
        console.warn('Audio visualizer fallback:', audioErr);
      }

      // 3. Determine best supported mime type
      let mimeType = 'audio/webm;codecs=opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        if (MediaRecorder.isTypeSupported('audio/webm')) {
          mimeType = 'audio/webm';
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          mimeType = 'audio/mp4';
        } else {
          mimeType = '';
        }
      }

      const recorder = mimeType 
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { 
          type: mimeType || 'audio/webm' 
        });
        await processAudio(audioBlob);
      };

      // Start recording
      recorder.start(250);
      setState('recording');
      setRecordDuration(0);

      // Start duration timer
      timerIntervalRef.current = window.setInterval(() => {
        setRecordDuration(prev => {
          // Soft cap at 45 seconds for web playground
          if (prev >= 45) {
            stopRecording();
            return 45;
          }
          return prev + 1;
        });
      }, 1000);

    } catch (err: unknown) {
      console.error('Microphone error:', err);
      setState('error');
      if (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        setErrorMessage('Microphone access was denied. Please allow microphone permissions in your browser to try Cuboidal.');
      } else {
        setErrorMessage('Could not initialize microphone. Please check your audio settings and try again.');
      }
      stopTracksAndAudioContext();
    }
  };

  const stopRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    stopTracksAndAudioContext();
  };

  const processAudio = async (blob: Blob) => {
    setState('processing');

    try {
      const formData = new FormData();
      formData.append('audio', blob, 'web_playground.webm');
      formData.append('language_code', 'unknown');
      formData.append('user_id', 'web_playground_visitor');

      const response = await fetch(ENGINE_DICTATE_URL, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || `Server returned HTTP ${response.status}`);
      }

      const data = await response.json();
      setResultText(data.final_text || data.raw_text || '');
      setRawText(data.raw_text || '');
      if (data.metrics && data.metrics.total_duration_ms) {
        setDurationMs(data.metrics.total_duration_ms);
      }
      setState('completed');
    } catch (err: unknown) {
      console.error('Dictate error:', err);
      setState('error');
      const msg = err instanceof Error ? err.message : 'Could not transcribe speech.';
      setErrorMessage(`${msg} (The cloud engine is live; please try speaking again).`);
    }
  };

  const handleCopy = () => {
    if (!resultText) return;
    navigator.clipboard.writeText(resultText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    stopTracksAndAudioContext();
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    setState('idle');
    setResultText('');
    setRawText('');
    setDurationMs(null);
    setErrorMessage('');
    setRecordDuration(0);
    setAudioLevels(new Array(16).fill(10));
  };

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const remainder = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${remainder.toString().padStart(2, '0')}`;
  };

  return (
    <section id="try-cuboidal" className="max-w-4xl mx-auto px-6 mb-24 sm:mb-32 scroll-mt-24">
      {/* Container Card */}
      <div className="bg-bone rounded-3xl p-6 sm:p-10 border border-stone shadow-paper relative overflow-hidden">
        
        {/* Subtle Warm Backdrop Glow */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-ember/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-forest/5 rounded-full blur-3xl pointer-events-none" />

        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-8 relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-linen text-ink border border-stone/80 text-xs font-mono font-semibold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5 text-ember" />
            <span>Interactive Live Demo</span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-agdasima font-bold uppercase tracking-tight text-ink mb-3">
            Try Cuboidal in Your Browser
          </h2>

          <p className="font-afacad text-base sm:text-lg text-driftwood leading-relaxed font-normal">
            No installation required. Click the mic, speak naturally in Hinglish, English, or any of 22 Indian languages, and watch our real cloud pipeline format your speech into clean text.
          </p>
        </div>

        {/* Interactive Console Card */}
        <div className="bg-parchment rounded-2xl border border-stone/80 p-6 sm:p-8 shadow-subtle relative z-10 transition-all">
          
          {/* STATE 1: IDLE */}
          {state === 'idle' && (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              {/* Obsidian Pill Button */}
              <button
                onClick={startRecording}
                className="group inline-flex items-center gap-3 px-8 py-4 rounded-full bg-ink hover:bg-black text-parchment font-inter font-semibold text-base transition-all duration-200 shadow-md hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
              >
                <div className="w-7 h-7 rounded-full bg-ember/90 group-hover:bg-ember flex items-center justify-center transition-colors">
                  <Mic className="w-4 h-4 text-white" />
                </div>
                <span>Click to Speak</span>
              </button>

              <p className="font-afacad text-sm text-ash mt-4">
                Click once, allow mic permissions, and speak. We support code-mixed Hinglish & English!
              </p>
            </div>
          )}

          {/* STATE 2: RECORDING */}
          {state === 'recording' && (
            <div className="flex flex-col items-center justify-center py-4 text-center">
              
              {/* Audio Equalizer Visualizer */}
              <div className="flex items-end justify-center gap-1.5 h-16 w-full max-w-xs mb-5 px-4">
                {audioLevels.map((lvl, idx) => (
                  <div
                    key={idx}
                    className="w-2.5 rounded-full bg-gradient-to-t from-ember via-ember/80 to-ink transition-all duration-75"
                    style={{ height: `${lvl}%` }}
                  />
                ))}
              </div>

              {/* Live Timer & Wave Status */}
              <div className="flex items-center gap-3 mb-6 font-mono text-xs">
                <span className="flex items-center gap-1.5 text-ember font-semibold animate-pulse">
                  <span className="w-2 h-2 rounded-full bg-ember" />
                  Listening live
                </span>
                <span className="text-stone">•</span>
                <span className="text-ink font-semibold">{formatSeconds(recordDuration)}</span>
                <span className="text-mist">/ 00:45 max</span>
              </div>

              {/* Stop & Transcribe Button */}
              <button
                onClick={stopRecording}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-ember hover:bg-[#d94400] text-white font-inter font-semibold text-sm transition-all duration-200 shadow-lg hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>Done Speaking — Transcribe</span>
              </button>
            </div>
          )}

          {/* STATE 3: PROCESSING */}
          {state === 'processing' && (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-4">
              <div className="relative">
                <div className="w-12 h-12 rounded-full border-3 border-stone/40 border-t-ember animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Zap className="w-4 h-4 text-ember animate-pulse" />
                </div>
              </div>

              <div>
                <h4 className="font-inter font-semibold text-ink text-base">
                  Transcribing & Formatting...
                </h4>
                <p className="font-afacad text-xs text-driftwood mt-1">
                  Saaras:v4 ASR &rarr; Hinglish Edit Operator &rarr; Smart Filler Filter
                </p>
              </div>
            </div>
          )}

          {/* STATE 4: COMPLETED */}
          {state === 'completed' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-stone/60 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-forest" />
                  <span className="font-afacad text-xs font-semibold text-forest uppercase tracking-wider">
                    Transcribed & Formatted
                  </span>
                </div>

                {/* Telemetry latency chip */}
                {durationMs && (
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-forest/10 border border-forest/30 text-forest font-mono text-[11px] font-semibold">
                    <Zap className="w-3 h-3 fill-current" />
                    <span>{durationMs}ms</span>
                  </div>
                )}
              </div>

              {/* Polished Output Text */}
              <div className="min-h-[90px] p-4 bg-bone/70 rounded-xl border border-stone/50 font-inter text-ink text-lg sm:text-xl font-medium leading-relaxed select-all">
                {resultText || <span className="text-mist italic">No speech detected. Please try speaking closer to your microphone.</span>}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopy}
                    disabled={!resultText}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-linen hover:bg-stone/50 text-ink font-inter text-xs font-semibold border border-stone/80 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-forest" />
                        <span className="text-forest">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-ash" />
                        <span>Copy Text</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-parchment hover:bg-linen text-driftwood hover:text-ink font-inter text-xs font-semibold border border-stone/80 transition-all cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Try Another</span>
                  </button>
                </div>

                <span className="font-mono text-[11px] text-mist">
                  Engine v1.0.6 • Hinglish-First
                </span>
              </div>
            </div>
          )}

          {/* STATE 5: ERROR */}
          {state === 'error' && (
            <div className="flex flex-col items-center justify-center py-6 text-center space-y-4">
              <div className="w-10 h-10 rounded-full bg-crimson/10 border border-crimson/30 flex items-center justify-center text-crimson">
                <AlertCircle className="w-5 h-5" />
              </div>

              <div className="max-w-md">
                <h4 className="font-inter font-semibold text-ink text-sm">
                  Something went wrong
                </h4>
                <p className="font-afacad text-xs text-driftwood mt-1 leading-relaxed">
                  {errorMessage || 'Failed to capture or transcribe audio.'}
                </p>
              </div>

              <button
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-ink hover:bg-black text-parchment font-inter text-xs font-semibold transition-all cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Try Again</span>
              </button>
            </div>
          )}

        </div>

        {/* Suggestion Prompt Chips */}
        <div className="mt-6 pt-6 border-t border-stone/60">
          <div className="flex items-center justify-between mb-3">
            <span className="font-afacad text-xs font-semibold text-driftwood uppercase tracking-wider flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-ember" />
              <span>Not sure what to say? Click a prompt and say it out loud:</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SAMPLE_PROMPTS.map((prompt, idx) => (
              <div
                key={idx}
                onClick={() => setSelectedPrompt(prompt.text)}
                className={`p-3 rounded-xl border transition-all cursor-pointer text-left ${
                  selectedPrompt === prompt.text
                    ? 'bg-linen border-ink shadow-sm'
                    : 'bg-parchment/60 hover:bg-linen/80 border-stone/60 hover:border-stone'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-inter text-xs font-semibold text-ink">
                    {prompt.title}
                  </span>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-bone text-driftwood border border-stone/60">
                    {prompt.badge}
                  </span>
                </div>
                <p className="font-afacad text-xs text-driftwood italic line-clamp-2">
                  &ldquo;{prompt.text}&rdquo;
                </p>
              </div>
            ))}
          </div>

          {selectedPrompt && state === 'idle' && (
            <div className="mt-3 p-2.5 rounded-lg bg-forest/10 border border-forest/30 flex items-center justify-between text-xs font-afacad text-forest animate-fadeIn">
              <span>Ready! Click <strong>&quot;Click to Speak&quot;</strong> above and read that sentence out loud.</span>
              <button 
                onClick={startRecording}
                className="underline font-semibold ml-2 hover:text-forest/80 cursor-pointer"
              >
                Start now &rarr;
              </button>
            </div>
          )}
        </div>

      </div>
    </section>
  );
}
