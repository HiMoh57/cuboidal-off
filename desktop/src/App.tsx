import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, Check } from 'lucide-react';
import { supabase } from './lib/supabase';
import { trackEvent, Sentry } from './lib/telemetry';


type DockState = 'idle' | 'dictation' | 'edit' | 'processing' | 'success';

/**
 * Resilient fetch utility with timeout and retry logic.
 * Retries on network errors (TypeError, AbortError) and transient gateway wake-up codes (502, 503, 504).
 */
async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  retries = 2,
  delayMs = 1200,
  timeoutMs = 35000
): Promise<Response> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      // Retry on transient server wake-up errors (502, 503, 504)
      if (!response.ok && [502, 503, 504].includes(response.status) && attempt < retries) {
        console.warn(`[Cuboidal Fetch] Attempt ${attempt + 1} got ${response.status}. Retrying in ${delayMs}ms...`);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      return response;
    } catch (err: any) {
      clearTimeout(timeoutId);
      if (attempt === retries) {
        throw err;
      }
      console.warn(`[Cuboidal Fetch] Attempt ${attempt + 1} failed: ${err.message || err}. Retrying in ${delayMs}ms...`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw new Error("Network request failed after retries");
}

const AZURE_CLOUD_URL = "https://cuboidal-engine.delightfulrock-6ab3c6fd.centralindia.azurecontainerapps.io";

export default function App() {
  const [dockState, setDockState] = useState<DockState>('idle');
  const [barHeights, setBarHeights] = useState<number[]>([4, 4, 4, 4, 4, 4, 4, 4, 4]);

  const dockStateRef = useRef<DockState>('idle');
  const selectedTextRef = useRef<string>('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const rmsRef = useRef<number>(0);

  // Phase 3: Pause-Resilient Audio Engine & Realtime Streaming Buffers
  const preRollBufferRef = useRef<Blob[]>([]);
  const preRollStreamRef = useRef<MediaStream | null>(null);
  const preRollRecorderRef = useRef<MediaRecorder | null>(null);
  const activeSocketRef = useRef<WebSocket | null>(null);
  const socketReadyRef = useRef<boolean>(false);
  const streamingDoneRef = useRef<boolean>(false);

  // Keep ref synchronized with state
  useEffect(() => {
    dockStateRef.current = dockState;
  }, [dockState]);

  // Phase 3: Continuous 200ms Circular Pre-Roll Audio Buffer
  useEffect(() => {
    let isCancelled = false;

    const initPreRoll = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (isCancelled) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        preRollStreamRef.current = stream;
        const recorder = new MediaRecorder(stream);
        preRollRecorderRef.current = recorder;

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            preRollBufferRef.current.push(e.data);
            // Maintain last 200ms-300ms window (2 to 3 slices of 100ms)
            if (preRollBufferRef.current.length > 3) {
              preRollBufferRef.current.shift();
            }
          }
        };

        recorder.start(100); // 100ms slice interval
      } catch (err) {
        console.warn("[Cuboidal Pre-Roll] Buffer initialization deferred:", err);
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        initPreRoll();
      }
    });

    return () => {
      isCancelled = true;
      if (preRollRecorderRef.current && preRollRecorderRef.current.state !== 'inactive') {
        try { preRollRecorderRef.current.stop(); } catch (e) {}
      }
      if (preRollStreamRef.current) {
        preRollStreamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  // Waveform Physics Loop (60 FPS)
  useEffect(() => {
    let startTime = performance.now();

    const updatePhysics = (timestamp: number) => {
      if (dockStateRef.current === 'dictation' || dockStateRef.current === 'edit') {
        const baseRms = rmsRef.current;
        const newHeights = Array.from({ length: 9 }, (_, i) => {
          // Harmonic wave rolling through the center with RMS mic energy
          const harmonic = Math.sin((timestamp - startTime) * 0.008 + i * 0.8) * 4;
          const height = baseRms * 28 + harmonic + 6;
          return Math.min(22, Math.max(4, height));
        });
        setBarHeights(newHeights);
      }
      animFrameRef.current = requestAnimationFrame(updatePhysics);
    };

    animFrameRef.current = requestAnimationFrame(updatePhysics);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  // Audio Recording Handlers
  const startRecording = async (isEditMode: boolean) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Setup Web Audio API for RMS level detection
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);

      audioContextRef.current = audioCtx;
      analyserRef.current = analyser;

      // Audio analysis interval
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const checkAudioLevel = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;
        rmsRef.current = avg / 255; // Normalized 0.0 to 1.0
        if (dockStateRef.current === 'dictation' || dockStateRef.current === 'edit') {
          setTimeout(checkAudioLevel, 30);
        }
      };
      checkAudioLevel();

      // Pre-seed audio chunks with the 200ms circular pre-roll buffer
      audioChunksRef.current = [...preRollBufferRef.current];
      streamingDoneRef.current = false;

      // Setup MediaRecorder with 100ms chunks for live streaming
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      // Attempt WebSocket connection to Sarvam Realtime endpoint via Engine proxy
      const CLOUD_URL = AZURE_CLOUD_URL;
      const API_BASE = (import.meta as any).env?.VITE_API_URL || CLOUD_URL;
      const wsUrl = `${API_BASE.replace(/^http/, 'ws')}/ws/dictate`;
      let wsFailed = false;

      if (!isEditMode) {
        try {
          const ws = new WebSocket(wsUrl);
          activeSocketRef.current = ws;
          socketReadyRef.current = false;

          ws.onopen = async () => {
            let activeUserId: string | null = null;
            let vocabList: string[] = [];
            let snippetsMap: Record<string, string> = {};

            try {
              const { data: sessionData } = await supabase.auth.getSession();
              activeUserId = sessionData?.session?.user?.id || null;
              const cachedVocab = localStorage.getItem('cuboidal_custom_vocabulary');
              if (cachedVocab) vocabList = JSON.parse(cachedVocab);
              const cachedSnippets = localStorage.getItem('cuboidal_custom_snippets');
              if (cachedSnippets) snippetsMap = JSON.parse(cachedSnippets);
            } catch (e) {}

            ws.send(JSON.stringify({
              type: "start",
              user_id: activeUserId,
              vocabulary: vocabList,
              snippets: snippetsMap,
              language_code: "auto"
            }));
          };

          ws.onmessage = async (event) => {
            try {
              const data = JSON.parse(event.data);
              if (data.type === "ready") {
                socketReadyRef.current = true;
              } else if (data.type === "final" && data.success) {
                streamingDoneRef.current = true;
                const textToInject = data.text || "";
                if (textToInject && !data.injected && window.cuboidalAPI?.invoke) {
                  try {
                    await window.cuboidalAPI.invoke('native-inject', textToInject);
                  } catch (e) {}
                }
                trackEvent('dictation_completed', {
                  word_count: textToInject.split(/\s+/).filter(Boolean).length,
                  mode: 'streaming'
                });
                setDockState('success');
                setTimeout(() => {
                  setDockState('idle');
                  selectedTextRef.current = '';
                }, 450);
              }
            } catch (e) {}
          };

          ws.onerror = () => {
            wsFailed = true;
          };
          ws.onclose = () => {
            socketReadyRef.current = false;
          };
        } catch (e) {
          wsFailed = true;
        }
      }

      mediaRecorder.ondataavailable = async (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);

          // Stream chunk over WebSocket if active and connected
          if (activeSocketRef.current && socketReadyRef.current && !wsFailed) {
            try {
              const arrayBuffer = await e.data.arrayBuffer();
              const bytes = new Uint8Array(arrayBuffer);
              let binary = '';
              for (let i = 0; i < bytes.byteLength; i++) {
                binary += String.fromCharCode(bytes[i]);
              }
              const base64 = btoa(binary);
              activeSocketRef.current.send(JSON.stringify({
                type: "audio",
                data: base64
              }));
            } catch (streamErr) {
              wsFailed = true;
            }
          }
        }
      };

      mediaRecorder.onstop = async () => {
        // Cleanup stream & audio context
        stream.getTracks().forEach(t => t.stop());
        if (audioContextRef.current) {
          audioContextRef.current.close().catch(() => {});
          audioContextRef.current = null;
        }

        // If streaming WebSocket was active and ready, send flush
        if (activeSocketRef.current && socketReadyRef.current && !wsFailed && !isEditMode) {
          try {
            activeSocketRef.current.send(JSON.stringify({ type: "flush" }));
            // Give streaming up to 3 seconds to deliver final text
            setTimeout(() => {
              if (!streamingDoneRef.current && dockStateRef.current === 'processing') {
                const mimeType = mediaRecorder.mimeType || 'audio/webm';
                const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
                handleAudioProcess(audioBlob, isEditMode);
              }
            }, 3000);
            return;
          } catch (e) {
            wsFailed = true;
          }
        }

        // Resilient Fallback: Synchronous REST endpoint
        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        await handleAudioProcess(audioBlob, isEditMode);
      };

      mediaRecorder.start(100); // 100ms time slice
      setDockState(isEditMode ? 'edit' : 'dictation');
    } catch (err) {
      console.error("[Cuboidal Dock] Microphone access error:", err);
      setDockState('idle');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      setDockState('processing');
      // Phase 3: 250ms trailing audio buffer to prevent chopping trailing syllables
      setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
      }, 250);
    }
  };

  const handleAudioProcess = async (audioBlob: Blob, isEditMode: boolean) => {
    setDockState('processing');
    try {
      const formData = new FormData();
      const filename = audioBlob.type.includes("wav") ? "recording.wav" : "recording.webm";
      formData.append("audio", audioBlob, filename);

      // Attach user_id and Supabase JWT token if authenticated
      let token: string | null = null;
      let activeUserId: string | null = null;
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session?.user?.id) {
          activeUserId = sessionData.session.user.id;
          formData.append("user_id", activeUserId);
        }
        if (sessionData?.session?.access_token) {
          token = sessionData.session.access_token;
        }
      } catch (e) {
        // Continue gracefully if offline
      }

      // Attach user's custom dictionary vocabulary
      try {
        const cachedVocab = localStorage.getItem('cuboidal_custom_vocabulary');
        if (cachedVocab) {
          formData.append("vocabulary", cachedVocab);
        } else if (activeUserId) {
          const userVocab = localStorage.getItem(`cuboidal_vocabulary_${activeUserId}`);
          if (userVocab) {
            const parsed = JSON.parse(userVocab);
            const words = Array.isArray(parsed) ? parsed.map((item: any) => item.word || item) : [];
            formData.append("vocabulary", JSON.stringify(words));
          }
        }
      } catch (e) {
        // Continue gracefully
      }

      // Attach user's custom snippets / blocks
      try {
        const cachedSnippets = localStorage.getItem('cuboidal_custom_snippets');
        if (cachedSnippets) {
          formData.append("snippets", cachedSnippets);
        }
      } catch (e) {
        // Continue gracefully
      }

      const CLOUD_URL = AZURE_CLOUD_URL;
      const API_BASE = (import.meta as any).env?.VITE_API_URL || CLOUD_URL;
      let endpoint = `${API_BASE}/dictate`;

      if (isEditMode && selectedTextRef.current) {
        endpoint = `${API_BASE}/edit`;
        formData.append("selected_text", selectedTextRef.current);
      }

      const headers: Record<string, string> = {};
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const res = await fetchWithRetry(endpoint, {
        method: "POST",
        headers,
        body: formData,
      });

      if (!res.ok) {
        throw new Error(`Server returned ${res.status}`);
      }

      const data = await res.json();
      if (data.success) {
        const textToInject = data.final_text || data.transformed_text || "";

        // Inject text at cursor via native Win32 driver if remote server did not inject locally
        if (textToInject && !data.injected && window.cuboidalAPI?.invoke) {
          try {
            await window.cuboidalAPI.invoke('native-inject', textToInject);
          } catch (injectErr) {
            console.error('[Cuboidal Dock] Native inject error:', injectErr);
          }
        }

        trackEvent(isEditMode ? 'edit_layer_used' : 'dictation_completed', {
          word_count: textToInject 
            ? textToInject.split(/\s+/).filter(Boolean).length 
            : 0,
          is_edit: isEditMode,
          mode: isEditMode ? 'edit' : 'dictate',
        });

        // State 5: Success (✓) for ~400ms before snapping back to dot
        setDockState('success');
        setTimeout(() => {
          setDockState('idle');
          selectedTextRef.current = '';
        }, 450);
      } else {
        setDockState('idle');
        selectedTextRef.current = '';
      }
    } catch (err) {
      console.error("[Cuboidal Dock] Process error:", err);
      Sentry.captureException(err);
      trackEvent('voice_process_failed', {
        error: String(err),
        is_edit: isEditMode,
      });
      setDockState('idle');
      selectedTextRef.current = '';
    }
  };

  // Hotkey trigger logic
  const handleHotkey = async () => {
    // Auth guard: Never trigger dictation if unauthenticated
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session?.user) {
        return;
      }
    } catch {
      return;
    }

    const currentState = dockStateRef.current;

    if (currentState === 'idle') {
      // 1. Check if user highlighted text
      let hasSelection = false;
      try {
        if (window.cuboidalAPI?.invoke) {
          const capData = await window.cuboidalAPI.invoke('native-capture-selection');
          if (capData?.has_selection && capData?.selected_text) {
            hasSelection = true;
            selectedTextRef.current = capData.selected_text;
          } else {
            selectedTextRef.current = '';
          }
        } else {
          // Fallback for local engine
          const captureRes = await fetch("http://127.0.0.1:8420/capture-selection", {
            method: "POST"
          });
          if (captureRes.ok) {
            const capData = await captureRes.json();
            if (capData.has_selection && capData.selected_text) {
              hasSelection = true;
              selectedTextRef.current = capData.selected_text;
            } else {
              selectedTextRef.current = '';
            }
          }
        }
      } catch (e) {
        selectedTextRef.current = '';
      }

      // 2. Start recording in appropriate mode
      await startRecording(hasSelection);
    } else if (currentState === 'dictation' || currentState === 'edit') {
      // Release/Toggle: Stop recording & process
      stopRecording();
    }
  };

  useEffect(() => {
    // Fire-and-forget silent warm-up ping only if authenticated
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        const CLOUD_URL = AZURE_CLOUD_URL;
        const API_BASE = (import.meta as any).env?.VITE_API_URL || CLOUD_URL;
        fetch(`${API_BASE}/health`).catch(() => {});
      }
    });

    if (window.cuboidalAPI?.receive) {
      window.cuboidalAPI.receive('hotkey-trigger', () => {
        handleHotkey();
      });
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (dockStateRef.current === 'dictation' || dockStateRef.current === 'edit') {
          if (mediaRecorderRef.current) mediaRecorderRef.current.stop();
        }
        setDockState('idle');
        selectedTextRef.current = '';
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Compute dynamic pill width class strictly based on 5 states
  const getPillWidth = () => {
    switch (dockState) {
      case 'dictation':
        return 'w-[98px] min-w-[98px]';
      case 'edit':
        return 'w-[122px] min-w-[122px]';
      case 'processing':
      case 'success':
      case 'idle':
      default:
        return 'w-[72px] min-w-[72px]';
    }
  };

  return (
    <div className="w-full h-full flex items-center justify-center p-0 m-0">
      
      {/* The Obsidian Pill */}
      <div 
        onClick={handleHotkey}
        className={`pill-card ${getPillWidth()} cursor-pointer`}
        title="Cuboidal (Alt+Space)"
      >
        {/* State 1: IDLE [ • ] */}
        {dockState === 'idle' && (
          <div className="w-[7px] h-[7px] rounded-full bg-white opacity-80" />
        )}

        {/* State 2: DICTATION [ ılı|lı|lıı ] */}
        {dockState === 'dictation' && (
          <div className="flex items-center gap-[2px] h-[22px]">
            {barHeights.map((h, i) => (
              <div 
                key={i} 
                className="w-[2.5px] rounded-full bg-white transition-all duration-75"
                style={{ height: `${h}px` }}
              />
            ))}
          </div>
        )}

        {/* State 3: EDIT LAYER [ ✦ ılı|lı|lıı ] */}
        {dockState === 'edit' && (
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-white animate-pulse shrink-0" />
            <div className="flex items-center gap-[2px] h-[22px]">
              {barHeights.map((h, i) => (
                <div 
                  key={i} 
                  className="w-[2.5px] rounded-full bg-white transition-all duration-75"
                  style={{ height: `${h}px` }}
                />
              ))}
            </div>
          </div>
        )}

        {/* State 4: PROCESSING [ ◌ ] */}
        {dockState === 'processing' && (
          <div className="spinner" />
        )}

        {/* State 5: SUCCESS [ ✓ ] */}
        {dockState === 'success' && (
          <Check className="w-4 h-4 text-white stroke-[2.5]" />
        )}

      </div>

    </div>
  );
}
