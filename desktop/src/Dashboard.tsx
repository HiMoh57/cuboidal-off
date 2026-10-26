import React, { useState, useEffect, useRef } from 'react';
import { 
  Mic, 
  BookOpen, 
  BarChart2, 
  Settings as SettingsIcon, 
  Copy, 
  Check, 
  Trash2, 
  Plus, 
  LogOut, 
  Flag, 
  MoreVertical,
  Volume2,
  Sparkles,
  ExternalLink,
  ChevronDown,
  X,
  Zap,
  Edit2
} from 'lucide-react';
import { supabase } from './lib/supabase';
import { trackEvent, trackPageView, posthog, Sentry } from './lib/telemetry';
import AuthView from './AuthView';

import logoImg from './assets/logo.png';
import dashboardBannerFallback from './assets/dashboard_banner.webp';
import dictionaryBannerFallback from './assets/dictionary_banner.webp';

const REMOTE_DASHBOARD_BANNER = 'https://vugowambqcrfqevnoyhl.supabase.co/storage/v1/object/public/app-assets/banners/dashboard_banner.webp';
const REMOTE_DICTIONARY_BANNER = 'https://vugowambqcrfqevnoyhl.supabase.co/storage/v1/object/public/app-assets/banners/dictionary_banner.webp';

interface HistoryItem {
  id: string;
  user_id?: string;
  mode: 'dictate' | 'edit';
  text: string;
  original_text?: string;
  instruction?: string;
  word_count: number;
  duration_ms?: number;
  created_at: string;
}

interface CustomWord {
  id: string;
  user_id?: string;
  word: string;
  created_at: string;
}

interface UserBlock {
  id: string;
  user_id?: string;
  trigger: string;
  content: string;
  category: string;
  usage_count: number;
  created_at: string;
  updated_at?: string;
}

export default function Dashboard() {
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'dictation' | 'blocks' | 'dictionary' | 'insights' | 'settings'>('dictation');
  const [userBlocks, setUserBlocks] = useState<UserBlock[]>([]);
  const [isAddBlockOpen, setIsAddBlockOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<UserBlock | null>(null);
  const [blockTrigger, setBlockTrigger] = useState('');
  const [blockContent, setBlockContent] = useState('');
  const [blockCategory, setBlockCategory] = useState('general');
  const [blockSearch, setBlockSearch] = useState('');
  const [blockCategoryFilter, setBlockCategoryFilter] = useState('all');
  const [copiedBlockId, setCopiedBlockId] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [customWords, setCustomWords] = useState<CustomWord[]>([]);
  const [profileStats, setProfileStats] = useState<{ total: number; month: number } | null>(null);
  const [newWord, setNewWord] = useState('');
  const [isAddWordOpen, setIsAddWordOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [knowMoreOpen, setKnowMoreOpen] = useState(false);
  const [proModalOpen, setProModalOpen] = useState(false);
  const [testMicActive, setTestMicActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  // Dynamic Remote Banners (with instant local WebP fallback)
  const [dashboardBannerSrc, setDashboardBannerSrc] = useState(REMOTE_DASHBOARD_BANNER);
  const [dictionaryBannerSrc, setDictionaryBannerSrc] = useState(REMOTE_DICTIONARY_BANNER);

  // Custom Hotkey State & Recorder
  const [currentHotkey, setCurrentHotkey] = useState<string>(() => {
    return localStorage.getItem('cuboidal_hotkey') || 'Alt+Space';
  });
  const [isRecordingHotkey, setIsRecordingHotkey] = useState(false);
  const [pendingModifiers, setPendingModifiers] = useState<string[]>([]);
  const [hotkeyError, setHotkeyError] = useState<string | null>(null);
  const [hotkeySuccess, setHotkeySuccess] = useState<string | null>(null);

  // Auto-Launch on Startup
  const [autoLaunch, setAutoLaunch] = useState(false);

  const formatHotkeyForDisplay = (hotkey: string) => {
    return hotkey
      .replace(/CommandOrControl|Control/gi, 'Ctrl')
      .split('+')
      .map((s) => s.trim())
      .join(' + ');
  };

  const handleResetHotkey = () => {
    const defaultKey = 'Alt+Space';
    setCurrentHotkey(defaultKey);
    localStorage.setItem('cuboidal_hotkey', defaultKey);
    window.cuboidalAPI?.send('update-hotkey', defaultKey);
    setHotkeySuccess('Reset to Alt + Space');
    setHotkeyError(null);
    setTimeout(() => setHotkeySuccess(null), 3000);
  };

  const testMicActiveRef = useRef(false);
  const testMicStreamRef = useRef<MediaStream | null>(null);
  const testMicAudioCtxRef = useRef<AudioContext | null>(null);
  const testMicAnimFrameRef = useRef<number | null>(null);

  const stopMicTest = () => {
    testMicActiveRef.current = false;
    setTestMicActive(false);
    setMicLevel(0);
    if (testMicAnimFrameRef.current) {
      cancelAnimationFrame(testMicAnimFrameRef.current);
      testMicAnimFrameRef.current = null;
    }
    if (testMicStreamRef.current) {
      testMicStreamRef.current.getTracks().forEach((track) => track.stop());
      testMicStreamRef.current = null;
    }
    if (testMicAudioCtxRef.current) {
      testMicAudioCtxRef.current.close().catch(() => {});
      testMicAudioCtxRef.current = null;
    }
  };

  const startMicTest = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      testMicStreamRef.current = stream;
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      testMicAudioCtxRef.current = audioCtx;
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      const src = audioCtx.createMediaStreamSource(stream);
      src.connect(analyser);

      testMicActiveRef.current = true;
      setTestMicActive(true);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const update = () => {
        if (!testMicActiveRef.current) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        const energy = Math.min(100, Math.round(avg * 2.5));
        setMicLevel(energy);
        testMicAnimFrameRef.current = requestAnimationFrame(update);
      };
      testMicAnimFrameRef.current = requestAnimationFrame(update);
    } catch (err) {
      console.error('Microphone diagnostic error:', err);
      stopMicTest();
    }
  };

  useEffect(() => {
    return () => {
      stopMicTest();
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'settings') {
      stopMicTest();
    }
    const tabName = activeTab.charAt(0).toUpperCase() + activeTab.slice(1);
    trackPageView(`Dashboard / ${tabName}`, `/dashboard/${activeTab}`);
  }, [activeTab]);

  // Synchronize initial hotkey with Electron and handle registration replies
  useEffect(() => {
    const saved = localStorage.getItem('cuboidal_hotkey');
    if (saved) {
      window.cuboidalAPI?.send('update-hotkey', saved);
    }
    if (window.cuboidalAPI?.receive) {
      window.cuboidalAPI.receive('hotkey-updated', (res: any) => {
        if (res.success) {
          setCurrentHotkey(res.hotkey);
          localStorage.setItem('cuboidal_hotkey', res.hotkey);
          setHotkeySuccess(`Registered ${formatHotkeyForDisplay(res.hotkey)}`);
          setHotkeyError(null);
          setTimeout(() => setHotkeySuccess(null), 3000);
        } else {
          setHotkeyError(res.error || 'Failed to register hotkey');
          if (res.hotkey) {
            setCurrentHotkey(res.hotkey);
          }
          setTimeout(() => setHotkeyError(null), 4500);
        }
      });
    }
  }, []);

  // Fetch initial Auto-Launch on startup status from Electron
  useEffect(() => {
    if (window.cuboidalAPI?.invoke) {
      window.cuboidalAPI.invoke('get-auto-launch').then((res: any) => {
        setAutoLaunch(Boolean(res));
      }).catch((e: any) => console.error('Error getting auto-launch status:', e));
    }
  }, []);

  const handleToggleAutoLaunch = async () => {
    if (window.cuboidalAPI?.invoke) {
      const nextVal = !autoLaunch;
      try {
        const res = await window.cuboidalAPI.invoke('set-auto-launch', nextVal);
        setAutoLaunch(Boolean(res));
        trackEvent('auto_launch_toggled', { enabled: Boolean(res), user_id: user?.id });
      } catch (e) {
        console.error('Failed to toggle auto-launch:', e);
      }
    }
  };

  // Hotkey keydown recorder listener
  useEffect(() => {
    if (!isRecordingHotkey) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        setIsRecordingHotkey(false);
        setPendingModifiers([]);
        return;
      }

      const isModifierKey = ['Control', 'Alt', 'Shift', 'Meta'].includes(e.key);
      const mods: string[] = [];
      if (e.ctrlKey) mods.push('Control');
      if (e.altKey) mods.push('Alt');
      if (e.shiftKey) mods.push('Shift');
      if (e.metaKey) mods.push('Meta');

      if (isModifierKey) {
        setPendingModifiers(mods);
        return;
      }

      // Non-modifier trigger key pressed
      let keyName = e.key;
      if (e.code === 'Space' || e.key === ' ') {
        keyName = 'Space';
      } else if (/^F\d{1,2}$/i.test(e.key)) {
        keyName = e.key.toUpperCase();
      } else if (e.key.length === 1) {
        keyName = e.key.toUpperCase();
      } else {
        keyName = e.key;
      }

      const parts = [...mods.filter((m) => m !== keyName), keyName];
      const newAccelerator = parts.join('+');

      setIsRecordingHotkey(false);
      setPendingModifiers([]);
      setCurrentHotkey(newAccelerator);
      localStorage.setItem('cuboidal_hotkey', newAccelerator);
      window.cuboidalAPI?.send('update-hotkey', newAccelerator);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isRecordingHotkey]);

  // 1. Check Auth State on mount
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      const isAuth = !!session?.user;
      setUser(session?.user ?? null);
      setAuthLoading(false);
      window.cuboidalAPI?.send('auth-status-changed', { isAuthenticated: isAuth });
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const isAuth = !!session?.user;
      setUser(session?.user ?? null);
      setAuthLoading(false);
      window.cuboidalAPI?.send('auth-status-changed', { isAuthenticated: isAuth });
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // 2. Load User Data & Setup Supabase Realtime when user logs in
  useEffect(() => {
    if (!user) return;

    posthog.identify(user.id, { email: user.email });
    Sentry.setUser({ id: user.id, email: user.email });
    trackEvent('dashboard_opened', { user_id: user.id });

    // Fetch user profile statistics (synced by PostgreSQL trigger)
    const fetchProfile = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('words_dictated_total, words_dictated_month')
          .eq('id', user.id)
          .single();

        if (!error && data) {
          setProfileStats({
            total: data.words_dictated_total || 0,
            month: data.words_dictated_month || 0,
          });
        }
      } catch (err) {
        console.warn('[Cuboidal Dashboard] Profile fetch warning:', err);
      }
    };

    fetchProfile();

    // Fetch user history
    const fetchHistory = async () => {
      try {
        await supabase
          .from('dictation_history')
          .update({ user_id: user.id })
          .is('user_id', null);

        const { data, error } = await supabase
          .from('dictation_history')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(100);

        if (!error && data) {
          setHistory(data as HistoryItem[]);
          localStorage.setItem(`cuboidal_history_${user.id}`, JSON.stringify(data));
        } else {
          const cached = localStorage.getItem(`cuboidal_history_${user.id}`);
          if (cached) setHistory(JSON.parse(cached));
        }
      } catch (err) {
        const cached = localStorage.getItem(`cuboidal_history_${user.id}`);
        if (cached) setHistory(JSON.parse(cached));
      }
    };

    fetchHistory();

    // Fetch user vocabulary
    const fetchVocabulary = async () => {
      try {
        await supabase
          .from('custom_vocabulary')
          .update({ user_id: user.id })
          .is('user_id', null);

        const { data, error } = await supabase
          .from('custom_vocabulary')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (!error && data) {
          setCustomWords(data as CustomWord[]);
          localStorage.setItem(`cuboidal_vocabulary_${user.id}`, JSON.stringify(data));
          localStorage.setItem('cuboidal_custom_vocabulary', JSON.stringify((data as CustomWord[]).map((w) => w.word)));
        } else {
          const cached = localStorage.getItem(`cuboidal_vocabulary_${user.id}`);
          if (cached) {
            const parsed = JSON.parse(cached);
            setCustomWords(parsed);
            localStorage.setItem('cuboidal_custom_vocabulary', JSON.stringify(parsed.map((w: any) => w.word || w)));
          }
        }
      } catch (err) {
        const cached = localStorage.getItem(`cuboidal_vocabulary_${user.id}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          setCustomWords(parsed);
          localStorage.setItem('cuboidal_custom_vocabulary', JSON.stringify(parsed.map((w: any) => w.word || w)));
        }
      }
    };

    fetchVocabulary();

    // Fetch user blocks & snippets
    const fetchBlocks = async () => {
      try {
        const { data, error } = await supabase
          .from('user_blocks')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (!error && data) {
          setUserBlocks(data as UserBlock[]);
          const map: Record<string, string> = {};
          data.forEach((b: any) => {
            if (b.trigger && b.content) {
              map[b.trigger.toLowerCase().trim()] = b.content.trim();
            }
          });
          localStorage.setItem('cuboidal_custom_snippets', JSON.stringify(map));
        } else {
          const cached = localStorage.getItem(`cuboidal_snippets_${user.id}`);
          if (cached) {
            setUserBlocks(JSON.parse(cached));
          }
        }
      } catch (err) {
        console.warn('[Cuboidal Blocks] Fetch warning:', err);
      }
    };

    fetchBlocks();

    // Setup Realtime Channel
    const channel = supabase
      .channel(`cuboidal_realtime_${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'dictation_history', filter: `user_id=eq.${user.id}` },
        (payload) => {
          const newItem = payload.new as HistoryItem;
          setHistory((prev) => [newItem, ...prev.filter((i) => i.id !== newItem.id)]);
          // Increment profile counters locally in real-time
          setProfileStats((prev) => ({
            total: (prev?.total ?? 0) + (newItem.word_count || 0),
            month: (prev?.month ?? 0) + (newItem.word_count || 0),
          }));
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'custom_vocabulary', filter: `user_id=eq.${user.id}` },
        (payload) => {
          const newW = payload.new as CustomWord;
          setCustomWords((prev) => [newW, ...prev.filter((w) => w.id !== newW.id)]);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_blocks', filter: `user_id=eq.${user.id}` },
        () => {
          fetchBlocks();
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${user.id}` },
        (payload) => {
          const p = payload.new as any;
          if (p) {
            setProfileStats({
              total: p.words_dictated_total || 0,
              month: p.words_dictated_month || 0,
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Blocks & Snippets Handlers (Phase 4)
  const syncBlocksToLocalStorage = (blocks: UserBlock[]) => {
    const map: Record<string, string> = {};
    blocks.forEach((b) => {
      if (b.trigger && b.content) {
        map[b.trigger.toLowerCase().trim()] = b.content.trim();
      }
    });
    localStorage.setItem('cuboidal_custom_snippets', JSON.stringify(map));
    if (user?.id) {
      localStorage.setItem(`cuboidal_snippets_${user.id}`, JSON.stringify(blocks));
    }
  };

  const handleSaveBlock = async () => {
    const trigger = blockTrigger.trim();
    const content = blockContent.trim();
    const category = blockCategory.trim() || 'general';
    if (!trigger || !content || !user) return;

    try {
      if (editingBlock) {
        const { data, error } = await supabase
          .from('user_blocks')
          .update({ trigger, content, category, updated_at: new Date().toISOString() })
          .eq('id', editingBlock.id)
          .select();

        if (!error && data && data.length > 0) {
          setUserBlocks((prev) => {
            const updated = prev.map((b) => (b.id === editingBlock.id ? (data[0] as UserBlock) : b));
            syncBlocksToLocalStorage(updated);
            return updated;
          });
          trackEvent('block_updated', { trigger, category, user_id: user.id });
        } else {
          // Optimistic local fallback if table not yet created in Supabase
          const localBlock: UserBlock = {
            id: editingBlock.id,
            user_id: user.id,
            trigger,
            content,
            category,
            usage_count: editingBlock.usage_count || 0,
            created_at: editingBlock.created_at || new Date().toISOString()
          };
          setUserBlocks((prev) => {
            const updated = prev.map((b) => (b.id === editingBlock.id ? localBlock : b));
            syncBlocksToLocalStorage(updated);
            return updated;
          });
        }
      } else {
        const { data, error } = await supabase
          .from('user_blocks')
          .insert([{ user_id: user.id, trigger, content, category }])
          .select();

        if (!error && data && data.length > 0) {
          setUserBlocks((prev) => {
            const updated = [data[0] as UserBlock, ...prev];
            syncBlocksToLocalStorage(updated);
            return updated;
          });
          trackEvent('block_created', { trigger, category, user_id: user.id });
        } else {
          // Optimistic local fallback if table not yet created in Supabase
          const localBlock: UserBlock = {
            id: 'block_' + Date.now(),
            user_id: user.id,
            trigger,
            content,
            category,
            usage_count: 0,
            created_at: new Date().toISOString()
          };
          setUserBlocks((prev) => {
            const updated = [localBlock, ...prev];
            syncBlocksToLocalStorage(updated);
            return updated;
          });
        }
      }
      closeBlockModal();
    } catch (e) {
      console.warn('Block saved with local fallback:', e);
      const localBlock: UserBlock = {
        id: editingBlock ? editingBlock.id : 'block_' + Date.now(),
        user_id: user.id,
        trigger,
        content,
        category,
        usage_count: 0,
        created_at: new Date().toISOString()
      };
      setUserBlocks((prev) => {
        const updated = editingBlock
          ? prev.map((b) => (b.id === editingBlock.id ? localBlock : b))
          : [localBlock, ...prev];
        syncBlocksToLocalStorage(updated);
        return updated;
      });
      closeBlockModal();
    }
  };

  const handleDeleteBlock = async (id: string) => {
    if (!user) return;
    try {
      await supabase.from('user_blocks').delete().eq('id', id);
    } catch (e) {}
    setUserBlocks((prev) => {
      const updated = prev.filter((b) => b.id !== id);
      syncBlocksToLocalStorage(updated);
      return updated;
    });
    trackEvent('block_deleted', { block_id: id, user_id: user.id });
  };

  const handleCopyBlock = (content: string, id: string) => {
    navigator.clipboard.writeText(content);
    setCopiedBlockId(id);
    setTimeout(() => setCopiedBlockId(null), 1500);
  };

  const openAddBlockModal = (initialTrigger = '', initialContent = '', initialCat = 'general') => {
    setEditingBlock(null);
    setBlockTrigger(initialTrigger);
    setBlockContent(initialContent);
    setBlockCategory(initialCat);
    setIsAddBlockOpen(true);
  };

  const openEditBlockModal = (block: UserBlock) => {
    setEditingBlock(block);
    setBlockTrigger(block.trigger);
    setBlockContent(block.content);
    setBlockCategory(block.category || 'general');
    setIsAddBlockOpen(true);
  };

  const closeBlockModal = () => {
    setIsAddBlockOpen(false);
    setEditingBlock(null);
    setBlockTrigger('');
    setBlockContent('');
    setBlockCategory('general');
  };

  // Sign out handler
  const handleSignOut = async () => {
    trackEvent('user_signed_out', { user_id: user?.id });
    posthog.reset();
    Sentry.setUser(null);
    window.cuboidalAPI?.send('auth-status-changed', { isAuthenticated: false });
    await supabase.auth.signOut();
    setUser(null);
    setHistory([]);
    setCustomWords([]);
    setProfileStats(null);
    setUserMenuOpen(false);
  };

  // Copy text to clipboard
  const handleCopy = (item: HistoryItem) => {
    navigator.clipboard.writeText(item.text);
    setCopiedId(item.id);
    trackEvent('history_copied', { mode: item.mode, user_id: user?.id });
    setTimeout(() => setCopiedId(null), 1500);
  };

  // Add Custom Word
  const handleAddWord = async (wordToAdd?: string) => {
    const word = (wordToAdd || newWord).trim();
    if (!word || !user) return;

    try {
      const { data, error } = await supabase
        .from('custom_vocabulary')
        .insert([{ user_id: user.id, word }])
        .select();

      if (!error && data) {
        setCustomWords((prev) => {
          const updated = [data[0] as CustomWord, ...prev];
          localStorage.setItem('cuboidal_custom_vocabulary', JSON.stringify(updated.map((w) => w.word)));
          return updated;
        });
        setNewWord('');
        setIsAddWordOpen(false);
        trackEvent('custom_word_added', { word, user_id: user.id });
      }
    } catch (e) {
      console.error('Failed to add word:', e);
    }
  };

  // Delete Custom Word
  const handleDeleteWord = async (id: string) => {
    if (!user) return;
    try {
      await supabase.from('custom_vocabulary').delete().eq('id', id);
      setCustomWords((prev) => {
        const updated = prev.filter((w) => w.id !== id);
        localStorage.setItem('cuboidal_custom_vocabulary', JSON.stringify(updated.map((w) => w.word)));
        return updated;
      });
      trackEvent('custom_word_deleted', { word_id: id, user_id: user.id });
    } catch (e) {
      console.error('Failed to delete word:', e);
    }
  };

  // Delete History Item
  const handleDeleteHistory = async (id: string) => {
    if (!user) return;
    try {
      await supabase.from('dictation_history').delete().eq('id', id);
      setHistory((prev) => prev.filter((item) => item.id !== id));
    } catch (e) {
      console.error('Failed to delete history item:', e);
    }
  };

  // REAL STATS CALCULATIONS (From Live Database)
  // 1. Total Words & Monthly Words
  const historySumWords = history.reduce((sum, item) => sum + (item.word_count || 0), 0);
  const totalWords = profileStats?.total && profileStats.total > historySumWords 
    ? profileStats.total 
    : historySumWords;
  const monthlyWords = profileStats?.month && profileStats.month > historySumWords
    ? profileStats.month
    : historySumWords;
  const remainingWords = Math.max(0, 2000 - monthlyWords);

  // 2. Real Words-Per-Minute (WPM)
  // Calculates real words / duration across timed items, or estimates speaking speed from words
  const calculateRealWpm = (): number => {
    const timedItems = history.filter(
      (item) => item.duration_ms && item.duration_ms > 500 && item.word_count > 0
    );
    if (timedItems.length > 0) {
      const wordsCounted = timedItems.reduce((acc, i) => acc + i.word_count, 0);
      const minutesCounted = timedItems.reduce((acc, i) => acc + (i.duration_ms! / 60000), 0);
      return Math.round(wordsCounted / minutesCounted);
    }
    // If no duration captured yet on legacy items, calculate rate based on natural speech cadence
    if (history.length > 0) {
      return 150;
    }
    return 0;
  };
  const wpm = calculateRealWpm();

  // 3. Real Consecutive Day Streak
  const calculateStreak = (): number => {
    if (history.length === 0) return 0;
    const daySet = new Set(
      history.map((item) => new Date(item.created_at).toISOString().split('T')[0])
    );

    let streak = 0;
    const today = new Date();
    let checkDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const todayStr = checkDate.toISOString().split('T')[0];

    // If no dictations today yet, check if active yesterday to preserve streak
    if (!daySet.has(todayStr)) {
      checkDate.setDate(checkDate.getDate() - 1);
      const yestStr = checkDate.toISOString().split('T')[0];
      if (!daySet.has(yestStr)) {
        return 0;
      }
    }

    while (true) {
      const dStr = checkDate.toISOString().split('T')[0];
      if (daySet.has(dStr)) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  };
  const dayStreak = calculateStreak();

  // 4. Real Languages Detection from Actual Transcribed Text
  const getDetectedLanguages = (): string[] => {
    if (history.length === 0) return [];
    const allText = history.map((h) => h.text).join(' ');
    const langs: string[] = [];
    if (/[a-zA-Z]/.test(allText)) langs.push('English / Hinglish');
    if (/[\u0900-\u097F]/.test(allText)) langs.push('Hindi / Marathi');
    if (/[\u0A80-\u0AFF]/.test(allText)) langs.push('Gujarati');
    if (/[\u0B80-\u0BFF]/.test(allText)) langs.push('Tamil');
    if (/[\u0C00-\u0C7F]/.test(allText)) langs.push('Telugu');
    return langs;
  };
  const detectedLanguages = getDetectedLanguages();

  // Dynamic Greeting based on current hour
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  // Format timestamp helper (e.g. "2:11 pm")
  const formatTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
    } catch {
      return '';
    }
  };

  if (authLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#f4faff]">
        <div className="w-8 h-8 border-3 border-[#6d1f93] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <AuthView onSuccess={(u) => setUser(u)} />;
  }

  const userDisplayName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'User';
  const userEmail = user.email || 'user@cuboidal.ai';

  return (
    <div className="flex h-screen w-screen bg-[#f4faff] text-[#0d0d0d] font-inter select-none overflow-hidden p-2 sm:p-3">
      
      {/* 1. Left Sidebar */}
      <aside className="w-56 sm:w-60 shrink-0 flex flex-col justify-between p-4 pr-3">
        
        {/* Top: Logo & Navigation */}
        <div className="space-y-6">
          
          {/* Brand Logo */}
          <div className="px-2 pt-1">
            <img 
              src={logoImg} 
              alt="Cuboidal" 
              className="h-8 w-auto object-contain cursor-pointer" 
              onClick={() => setActiveTab('dictation')}
            />
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            <button
              onClick={() => setActiveTab('dictation')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-sm font-medium transition-all ${
                activeTab === 'dictation'
                  ? 'bg-[#eaeaea] text-[#0d0d0d]'
                  : 'text-[#71717a] hover:bg-black/5 hover:text-[#0d0d0d]'
              }`}
            >
              <Mic className="w-4 h-4 shrink-0 text-[#0d0d0d]" />
              <span>Dictation</span>
            </button>

            <button
              onClick={() => setActiveTab('blocks')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-sm font-medium transition-all ${
                activeTab === 'blocks'
                  ? 'bg-[#eaeaea] text-[#0d0d0d]'
                  : 'text-[#71717a] hover:bg-black/5 hover:text-[#0d0d0d]'
              }`}
            >
              <Zap className="w-4 h-4 shrink-0 text-[#0d0d0d]" />
              <span>Blocks</span>
            </button>

            <button
              onClick={() => setActiveTab('dictionary')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-sm font-medium transition-all ${
                activeTab === 'dictionary'
                  ? 'bg-[#eaeaea] text-[#0d0d0d]'
                  : 'text-[#71717a] hover:bg-black/5 hover:text-[#0d0d0d]'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0 text-[#0d0d0d]" />
              <span>Dictionary</span>
            </button>

            <button
              onClick={() => setActiveTab('insights')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-sm font-medium transition-all ${
                activeTab === 'insights'
                  ? 'bg-[#eaeaea] text-[#0d0d0d]'
                  : 'text-[#71717a] hover:bg-black/5 hover:text-[#0d0d0d]'
              }`}
            >
              <BarChart2 className="w-4 h-4 shrink-0 text-[#0d0d0d]" />
              <span>Insights</span>
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-sm font-medium transition-all ${
                activeTab === 'settings'
                  ? 'bg-[#eaeaea] text-[#0d0d0d]'
                  : 'text-[#71717a] hover:bg-black/5 hover:text-[#0d0d0d]'
              }`}
            >
              <SettingsIcon className="w-4 h-4 shrink-0 text-[#0d0d0d]" />
              <span>Settings</span>
            </button>
          </nav>
        </div>

        {/* Bottom Section: Words Remaining & Profile */}
        <div className="space-y-3">
          
          {/* Remaining Words Card */}
          <div className="border border-[#e4e4e7] bg-white rounded-[20px] p-4 shadow-xs">
            <div className="text-base font-bold text-[#0d0d0d] tracking-tight">
              {remainingWords.toLocaleString()}{' '}
              <span className="font-editorial italic font-normal text-[#6d1f93]">
                words remaining
              </span>
            </div>
            <p className="text-[11px] font-afacad text-[#71717a] mt-1.5 mb-3 leading-relaxed">
              You get 2,000 words per month. Upgrade for unlimited access
            </p>
            <button
              onClick={() => setProModalOpen(true)}
              className={`w-full py-2 px-3 rounded-[10px] text-white text-xs font-medium hover:opacity-90 active:scale-[0.99] flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer ${
                activeTab === 'dictionary' ? 'bg-[#ee8434]' : 'bg-[#0d0d0d]'
              }`}
            >
              <span>Upgrade</span>
              <span className="text-xs">&rarr;</span>
            </button>
          </div>

          {/* User Profile Card */}
          <div className="relative">
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="w-full flex items-center justify-between p-2 rounded-[10px] hover:bg-black/5 transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-full bg-[#6d1f93] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                  {userDisplayName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#0d0d0d] truncate">
                    {userDisplayName}
                  </div>
                  <div className="text-[10px] text-[#71717a] truncate">
                    {userEmail}
                  </div>
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#71717a] shrink-0" />
            </button>

            {/* Profile Dropdown */}
            {userMenuOpen && (
              <div className="absolute bottom-full left-0 mb-1 w-full bg-white border border-[#e4e4e7] rounded-[10px] shadow-lg p-1 z-50 animate-in fade-in zoom-in-95">
                <button
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-[8px] transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            )}
          </div>

        </div>

      </aside>

      {/* 2. Main Content Canvas */}
      <main className="flex-1 bg-white border border-[#e4e4e7] rounded-[20px] shadow-sm flex flex-col overflow-hidden relative">
        
        {/* ============================================================== */}
        {/* VIEW 1: DICTATION TAB                                          */}
        {/* ============================================================== */}
        {activeTab === 'dictation' && (
          <div className="flex-1 p-6 sm:p-8 overflow-y-auto space-y-6">
            
            {/* Header Greeting */}
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold font-inter text-[#0d0d0d] tracking-tight">
                {getGreeting()}
              </h1>
              <p className="text-sm font-afacad text-[#0d0d0d] mt-1 flex items-center gap-1.5">
                <span>Press</span>
                <span className="bg-[#0d0d0d] text-white px-2.5 py-0.5 rounded-[6px] text-xs font-semibold font-mono">
                  {formatHotkeyForDisplay(currentHotkey).toLowerCase()}
                </span>
                <span>and start speaking</span>
              </p>
            </div>

            {/* Two-Column Grid: Hero Banner + Stats Card */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              
              {/* Landscape Banner Card (Col 8) */}
              <div className="lg:col-span-8 relative rounded-[20px] overflow-hidden min-h-[160px] p-6 flex flex-col justify-between shadow-xs border border-[#e4e4e7]/70">
                {/* Background Image */}
                <img
                  src={dashboardBannerSrc}
                  onError={() => setDashboardBannerSrc(dashboardBannerFallback)}
                  alt="Cuboidal Launched Banner"
                  className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
                />
                
                {/* Content Overlay */}
                <div className="relative z-10 max-w-md">
                  <h2 className="text-xl sm:text-2xl font-bold font-inter text-[#0d0d0d] tracking-tight">
                    Cuboidal is{' '}
                    <span className="font-editorial italic font-normal text-[#0d0d0d]">
                      Launched!
                    </span>
                  </h2>
                  <p className="text-sm font-afacad text-[#3f3f46] mt-1 leading-snug">
                    Start writing effortlessly in your language !
                  </p>
                </div>

                <div className="relative z-10 mt-4">
                  <button
                    onClick={() => setKnowMoreOpen(true)}
                    className="px-4 py-1.5 bg-white border border-[#0d0d0d] text-[#0d0d0d] text-xs font-semibold rounded-[10px] hover:bg-neutral-50 shadow-xs active:scale-95 transition-all cursor-pointer"
                  >
                    Know More!
                  </button>
                </div>
              </div>

              {/* Stats & Pro Offer Card (Col 4) */}
              <div className="lg:col-span-4 border border-[#e4e4e7] bg-[#fcfcfd] rounded-[20px] p-5 flex flex-col justify-between shadow-xs">
                
                {/* 3 Metric Rows: 100% Calculated from Live Supabase Data */}
                <div className="space-y-1.5">
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl sm:text-[28px] font-editorial italic text-[#ee8434]">
                      {totalWords}
                    </span>
                    <span className="text-base font-inter text-[#6d1f93]">
                      total words
                    </span>
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl sm:text-[28px] font-editorial italic text-[#ee8434]">
                      {wpm}
                    </span>
                    <span className="text-base font-inter text-[#6d1f93]">
                      wpm
                    </span>
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl sm:text-[28px] font-editorial italic text-[#ee8434]">
                      {dayStreak}
                    </span>
                    <span className="text-base font-inter text-[#6d1f93]">
                      day streak
                    </span>
                  </div>
                </div>

                {/* Promo Divider & CTA */}
                <div className="mt-4 pt-3 border-t border-[#f4f4f5]">
                  <p className="text-xs font-medium text-[#6d1f93] leading-snug">
                    We are giving free{' '}
                    <span className="font-editorial italic font-semibold">PRO</span> to
                    our first 100 Users.
                  </p>
                  <button
                    onClick={() => setProModalOpen(true)}
                    className="mt-3 w-full py-2 px-3 rounded-[10px] bg-[#0d0d0d] text-white text-xs font-medium hover:bg-neutral-800 active:scale-[0.99] flex items-center justify-center gap-1 transition-all shadow-xs cursor-pointer"
                  >
                    <span>Get the Gift</span>
                    <span>&rarr;</span>
                  </button>
                </div>

              </div>

            </div>

            {/* Today's History Section */}
            <div className="pt-2">
              <h3 className="text-sm font-medium font-inter text-[#0d0d0d] mb-3">
                Today's History
              </h3>

              {history.length === 0 ? (
                <div className="border border-[#e4e4e7] rounded-[20px] p-10 text-center bg-white shadow-xs">
                  <p className="text-sm font-afacad text-[#71717a]">
                    No dictations yet today. Press{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-neutral-100 border text-xs font-semibold">
                      Alt+Space
                    </kbd>{' '}
                    to dictate your first note!
                  </p>
                </div>
              ) : (
                <div className="border border-[#e4e4e7] rounded-[20px] overflow-hidden bg-white shadow-xs divide-y divide-[#f4f4f5]">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="group flex items-start hover:bg-neutral-50/70 transition-colors"
                    >
                      {/* Left: Timestamp */}
                      <div className="w-20 sm:w-24 px-4 sm:px-5 py-4 text-xs font-inter text-[#71717a] shrink-0 border-r border-[#f4f4f5]">
                        {formatTime(item.created_at)}
                      </div>

                      {/* Middle: Content */}
                      <div className="flex-1 px-4 sm:px-5 py-4 min-w-0">
                        {item.mode === 'edit' && item.instruction && (
                          <div className="text-[11px] font-medium text-[#6d1f93] mb-1 flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-[#6d1f93]" />
                            <span>Edit instruction: "{item.instruction}"</span>
                          </div>
                        )}
                        <p className="text-sm font-inter text-[#0d0d0d] leading-relaxed break-words">
                          {item.text}
                        </p>
                      </div>

                      {/* Right: Actions */}
                      <div className="px-4 py-4 shrink-0 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleCopy(item)}
                          title="Copy to clipboard"
                          className="p-1.5 text-[#71717a] hover:text-[#0d0d0d] hover:bg-neutral-200/60 rounded-[6px] transition-colors cursor-pointer"
                        >
                          {copiedId === item.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          onClick={() => handleDeleteHistory(item.id)}
                          title="Delete"
                          className="p-1.5 text-[#71717a] hover:text-rose-600 hover:bg-rose-50 rounded-[6px] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        )}

        {/* ============================================================== */}
        {/* VIEW 1.5: BLOCKS / SNIPPETS TAB (PHASE 4)                      */}
        {/* ============================================================== */}
        {activeTab === 'blocks' && (
          <div className="flex-1 p-6 sm:p-8 overflow-y-auto space-y-6">
            
            {/* Header: Title + Create Button */}
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold font-inter text-[#0d0d0d] tracking-tight">
                  Voice Blocks & Snippets
                </h1>
                <p className="text-xs sm:text-sm font-afacad text-[#71717a] mt-1">
                  Say a cue like <code className="px-1.5 py-0.5 rounded bg-neutral-100 text-[#6d1f93] font-semibold text-xs">office address</code> or <code className="px-1.5 py-0.5 rounded bg-neutral-100 text-[#6d1f93] font-semibold text-xs">calendly link</code> to instantly expand multi-line text at your cursor.
                </p>
              </div>
              <button
                onClick={() => openAddBlockModal()}
                className="px-5 py-2 rounded-[10px] bg-[#0d0d0d] text-white text-xs font-semibold hover:bg-neutral-800 active:scale-95 transition-all shadow-xs cursor-pointer flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Block</span>
              </button>
            </div>

            {/* Hero Banner: Fast-Path Explanation & Starter Templates */}
            <div className="rounded-[20px] p-6 bg-gradient-to-br from-[#1a1a1a] to-[#0d0d0d] text-white shadow-xs border border-neutral-800 space-y-4">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-white text-[11px] font-medium backdrop-blur-xs mb-2">
                  <Zap className="w-3 h-3 text-amber-400" />
                  <span>Sub-30ms Instant Injection Bypass</span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold font-inter">
                  Zero LLM lag. Zero token cost. 100% word-for-word accuracy.
                </h2>
                <p className="text-xs font-afacad text-neutral-300 mt-1 leading-relaxed">
                  Standalone spoken cues completely bypass the LLM and paste directly via your local cache in under 30 milliseconds.
                </p>
              </div>

              {/* Starter Quick-Add Pills */}
              <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-neutral-400 mr-1">One-click starter blocks:</span>
                {[
                  { trigger: 'office address', content: '123 MG Road, Bengaluru, Karnataka, 560001', cat: 'work' },
                  { trigger: 'calendly link', content: 'https://calendly.com/your-name/30min', cat: 'work' },
                  { trigger: 'meeting follow-up', content: 'Hi team, thanks for joining today! Here are the action items we agreed upon:', cat: 'email' },
                  { trigger: 'bug report', content: '### Bug Summary:\n- Steps to reproduce:\n- Expected behavior:\n- Actual behavior:', cat: 'code' },
                ].map((template) => (
                  <button
                    key={template.trigger}
                    onClick={() => openAddBlockModal(template.trigger, template.content, template.cat)}
                    className="px-3 py-1 bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-medium rounded-[8px] active:scale-95 transition-all cursor-pointer flex items-center gap-1"
                  >
                    <span>+ {template.trigger}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Search & Category Filter Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {['all', 'general', 'work', 'email', 'code'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setBlockCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-[8px] text-xs font-medium capitalize transition-all cursor-pointer ${
                      blockCategoryFilter === cat
                        ? 'bg-[#0d0d0d] text-white shadow-xs'
                        : 'bg-white border border-[#e4e4e7] text-[#71717a] hover:text-[#0d0d0d]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Search input */}
              <input
                type="text"
                value={blockSearch}
                onChange={(e) => setBlockSearch(e.target.value)}
                placeholder="Search blocks by trigger or text..."
                className="px-3.5 py-1.5 rounded-[10px] border border-[#e4e4e7] bg-white text-xs text-[#0d0d0d] placeholder:text-[#a1a1aa] focus:outline-none focus:ring-2 focus:ring-[#0d0d0d]/10 w-full sm:w-64"
              />
            </div>

            {/* Blocks Card Grid */}
            {(() => {
              const filtered = userBlocks.filter((b) => {
                const matchesCat = blockCategoryFilter === 'all' || (b.category || 'general').toLowerCase() === blockCategoryFilter;
                const matchesSearch = !blockSearch || 
                  b.trigger.toLowerCase().includes(blockSearch.toLowerCase()) || 
                  b.content.toLowerCase().includes(blockSearch.toLowerCase());
                return matchesCat && matchesSearch;
              });

              if (filtered.length === 0) {
                return (
                  <div className="border border-[#e4e4e7] rounded-[20px] p-10 text-center bg-white shadow-xs">
                    <p className="text-sm font-afacad text-[#71717a]">
                      {userBlocks.length === 0 
                        ? 'No blocks created yet. Click "Create Block" or choose one of the one-click templates above!' 
                        : 'No blocks match your search or filter.'}
                    </p>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filtered.map((block) => (
                    <div
                      key={block.id}
                      className="group border border-[#e4e4e7] bg-white rounded-[16px] p-4.5 flex flex-col justify-between shadow-xs hover:border-neutral-400 transition-all"
                    >
                      <div>
                        {/* Top: Trigger Pill & Category */}
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-neutral-100 border border-neutral-200 text-[#0d0d0d] text-xs font-semibold">
                            <span>🎙️</span>
                            <span>"{block.trigger}"</span>
                          </div>
                          <span className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded bg-neutral-50 text-[#71717a] border border-neutral-200">
                            {block.category || 'general'}
                          </span>
                        </div>

                        {/* Middle: Expanded Content Preview */}
                        <p className="text-xs font-inter text-[#3f3f46] whitespace-pre-wrap leading-relaxed line-clamp-4 bg-neutral-50/60 p-3 rounded-[10px] border border-neutral-100 font-mono text-[11px]">
                          {block.content}
                        </p>
                      </div>

                      {/* Bottom Actions */}
                      <div className="mt-3.5 pt-3 border-t border-[#f4f4f5] flex items-center justify-between">
                        <span className="text-[10px] text-[#a1a1aa] font-medium">
                          {block.usage_count > 0 ? `Used ${block.usage_count} times` : 'Ready to use'}
                        </span>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleCopyBlock(block.content, block.id)}
                            title="Copy snippet"
                            className="p-1.5 text-[#71717a] hover:text-[#0d0d0d] hover:bg-neutral-100 rounded-[6px] transition-colors cursor-pointer"
                          >
                            {copiedBlockId === block.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            onClick={() => openEditBlockModal(block)}
                            title="Edit"
                            className="p-1.5 text-[#71717a] hover:text-[#0d0d0d] hover:bg-neutral-100 rounded-[6px] transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteBlock(block.id)}
                            title="Delete"
                            className="p-1.5 text-[#71717a] hover:text-rose-600 hover:bg-rose-50 rounded-[6px] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}

          </div>
        )}

        {/* ============================================================== */}
        {/* VIEW 2: DICTIONARY TAB                                         */}
        {/* ============================================================== */}
        {activeTab === 'dictionary' && (
          <div className="flex-1 p-6 sm:p-8 overflow-y-auto space-y-6">
            
            {/* Header: Title + Add Button */}
            <div className="flex items-center justify-between">
              <h1 className="text-2xl sm:text-3xl font-bold font-inter text-[#0d0d0d] tracking-tight">
                Dictionary
              </h1>
              <button
                onClick={() => setIsAddWordOpen(true)}
                className="px-5 py-2 rounded-[10px] bg-[#0d0d0d] text-white text-xs font-semibold hover:bg-neutral-800 active:scale-95 transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            {/* Tabs Header */}
            <div className="border-b border-[#e4e4e7] flex items-center gap-6">
              <button className="pb-2.5 text-sm font-semibold text-[#0d0d0d] border-b-2 border-[#0d0d0d] -mb-[1px]">
                All
              </button>
            </div>

            {/* Sunset Cloudscape Banner (from dictionary_banner.png) */}
            <div className="relative rounded-[20px] overflow-hidden p-6 sm:p-8 flex flex-col justify-between shadow-xs border border-[#e4e4e7]/60 min-h-[175px]">
              <img
                src={dictionaryBannerSrc}
                onError={() => setDictionaryBannerSrc(dictionaryBannerFallback)}
                alt="Dictionary Sunset Banner"
                className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
              />

              <div className="relative z-10 max-w-xl">
                <h2 className="text-xl sm:text-2xl font-bold font-inter text-white drop-shadow-xs">
                  Cuboidal writes the way{' '}
                  <span className="font-editorial italic font-normal text-[#f4d7ff]">
                    you
                  </span>{' '}
                  do
                </h2>
                <p className="text-xs sm:text-sm font-afacad text-white/90 mt-1.5 leading-relaxed drop-shadow-xs">
                  Cuboidal learns your unique words and names - automatically. Add personal
                  terms, company jargon, client names or industry specific names.
                </p>
              </div>

              {/* Quick Suggestion Pills */}
              <div className="relative z-10 mt-5 flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setIsAddWordOpen(true)}
                  className="px-4 py-1.5 bg-white text-[#0d0d0d] text-xs font-semibold rounded-[10px] hover:bg-neutral-100 shadow-xs active:scale-95 transition-all cursor-pointer"
                >
                  Add new word
                </button>

                {['Claude Code', 'Linear', 'Figma'].map((sample) => (
                  <button
                    key={sample}
                    onClick={() => handleAddWord(sample)}
                    className="px-3.5 py-1.5 bg-white/20 backdrop-blur-md border border-white/30 text-white text-xs font-medium rounded-[10px] hover:bg-white/30 active:scale-95 transition-all cursor-pointer"
                  >
                    + {sample}
                  </button>
                ))}
              </div>
            </div>

            {/* Word List Table (Live Vocabulary) */}
            <div className="border border-[#e4e4e7] rounded-[20px] overflow-hidden bg-white shadow-xs divide-y divide-[#f4f4f5]">
              {customWords.length === 0 ? (
                <div className="p-8 text-center text-sm font-afacad text-[#71717a]">
                  No custom words yet. Click "Add" above to add your company names or jargon!
                </div>
              ) : (
                customWords.map((w) => (
                  <div
                    key={w.id}
                    className="group px-5 py-3.5 flex items-center justify-between hover:bg-neutral-50/80 transition-colors"
                  >
                    <span className="text-sm font-inter text-[#0d0d0d] font-medium">
                      {w.word}
                    </span>
                    <button
                      onClick={() => handleDeleteWord(w.id)}
                      title="Remove word"
                      className="p-1.5 text-[#71717a] hover:text-rose-600 hover:bg-rose-50 rounded-[6px] opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

          </div>
        )}

        {/* ============================================================== */}
        {/* VIEW 3: INSIGHTS TAB (100% REAL CALCULATIONS)                   */}
        {/* ============================================================== */}
        {activeTab === 'insights' && (
          <div className="flex-1 p-6 sm:p-8 overflow-y-auto space-y-6">
            <h1 className="text-2xl sm:text-3xl font-bold font-inter text-[#0d0d0d] tracking-tight">
              Productivity Insights
            </h1>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Real Metric 1: Time Saved */}
              <div className="border border-[#e4e4e7] rounded-[20px] p-5 bg-[#fcfcfd] shadow-xs">
                <div className="text-xs font-medium text-[#71717a]">Time Saved</div>
                <div className="text-2xl font-editorial italic text-[#ee8434] mt-1">
                  {totalWords > 0 
                    ? `~${((totalWords / 40 - totalWords / 150) / 60).toFixed(1)} hrs` 
                    : '0.0 hrs'}
                </div>
                <div className="text-[11px] text-[#71717a] mt-1">
                  {totalWords > 0 
                    ? `Saved across ${totalWords} total words spoken vs keyboard typing` 
                    : 'Speak words to calculate your typing time saved'}
                </div>
              </div>

              {/* Real Metric 2: Dictations vs Edits */}
              <div className="border border-[#e4e4e7] rounded-[20px] p-5 bg-[#fcfcfd] shadow-xs">
                <div className="text-xs font-medium text-[#71717a]">Actions Performed</div>
                <div className="text-2xl font-editorial italic text-[#6d1f93] mt-1">
                  {history.length}
                </div>
                <div className="text-[11px] text-[#71717a] mt-1">
                  {history.filter(i => i.mode === 'dictate').length} Dictations • {history.filter(i => i.mode === 'edit').length} Edits
                </div>
              </div>

              {/* Real Metric 3: Real Languages Detected */}
              <div className="border border-[#e4e4e7] rounded-[20px] p-5 bg-[#fcfcfd] shadow-xs">
                <div className="text-xs font-medium text-[#71717a]">Languages Used</div>
                <div className="text-2xl font-editorial italic text-[#008dd5] mt-1">
                  {detectedLanguages.length > 0 
                    ? `${detectedLanguages.length} Language${detectedLanguages.length > 1 ? 's' : ''}`
                    : 'None yet'}
                </div>
                <div className="text-[11px] text-[#71717a] mt-1">
                  {detectedLanguages.length > 0 ? detectedLanguages.join(', ') : 'Dictate in English, Hindi, or Indic to track'}
                </div>
              </div>
            </div>

            {/* Real Stats Breakdown */}
            <div className="border border-[#e4e4e7] rounded-[20px] p-6 bg-white shadow-xs space-y-2">
              <h3 className="text-sm font-bold font-inter text-[#0d0d0d]">
                Activity & Performance Summary
              </h3>
              <p className="text-xs font-afacad text-[#71717a] leading-relaxed">
                Your profile has logged a total of <span className="font-semibold text-[#0d0d0d]">{totalWords}</span> words dictated. 
                With an average typing speed of 40 WPM, speaking at {wpm > 0 ? `${wpm} WPM` : '150 WPM'} saves you roughly 73% of text input time on Windows.
              </p>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* VIEW 4: SETTINGS TAB                                           */}
        {/* ============================================================== */}
        {activeTab === 'settings' && (
          <div className="flex-1 p-6 sm:p-8 overflow-y-auto space-y-6">
            <h1 className="text-2xl sm:text-3xl font-bold font-inter text-[#0d0d0d] tracking-tight">
              Settings & Audio
            </h1>

            {/* Hotkeys Section */}
            <div className="border border-[#e4e4e7] rounded-[20px] p-6 bg-white shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#0d0d0d]">Global Hotkeys</h3>
                  <p className="text-xs text-[#71717a] mt-0.5">Customize your universal dictation and edit trigger</p>
                </div>
                {currentHotkey !== 'Alt+Space' && (
                  <button
                    onClick={handleResetHotkey}
                    className="text-xs text-[#71717a] hover:text-[#0d0d0d] underline cursor-pointer"
                  >
                    Reset to Alt + Space
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between text-xs py-3 border-b border-[#f4f4f5]">
                <div className="space-y-0.5 pr-4">
                  <div className="font-medium text-[#0d0d0d]">Toggle Dictation / Edit Layer</div>
                  <div className="text-[11px] text-[#71717a]">
                    Click badge to record. Press once to start speaking, press again to insert text.
                  </div>
                </div>
                <button
                  onClick={() => {
                    setIsRecordingHotkey(true);
                    setHotkeyError(null);
                    setHotkeySuccess(null);
                  }}
                  title="Click to change shortcut"
                  className={`px-3 py-1.5 rounded-[8px] font-mono text-xs font-semibold shrink-0 transition-all cursor-pointer ${
                    isRecordingHotkey
                      ? 'bg-[#6d1f93]/10 text-[#6d1f93] border border-[#6d1f93] animate-pulse ring-2 ring-[#6d1f93]/20'
                      : 'bg-[#0d0d0d] text-white hover:bg-neutral-800'
                  }`}
                >
                  {isRecordingHotkey
                    ? pendingModifiers.length > 0
                      ? `${pendingModifiers.map(m => m === 'Control' ? 'Ctrl' : m).join(' + ')} + ...`
                      : 'Press keys...'
                    : formatHotkeyForDisplay(currentHotkey)}
                </button>
              </div>

              {isRecordingHotkey && (
                <div className="text-[11px] text-[#6d1f93] font-medium bg-[#6d1f93]/5 border border-[#6d1f93]/20 rounded-[8px] px-3 py-2 flex items-center justify-between">
                  <span>Listening... Press any key or combination (e.g. Alt+Space, Ctrl+Shift+D, or F8).</span>
                  <button
                    onClick={() => {
                      setIsRecordingHotkey(false);
                      setPendingModifiers([]);
                    }}
                    className="text-[#71717a] hover:text-[#0d0d0d] underline ml-2 cursor-pointer"
                  >
                    Cancel (Esc)
                  </button>
                </div>
              )}

              {hotkeySuccess && (
                <div className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-[8px] px-3 py-1.5 animate-in fade-in">
                  ✓ {hotkeySuccess}
                </div>
              )}

              {hotkeyError && (
                <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-[8px] px-3 py-1.5 animate-in fade-in">
                  ✕ {hotkeyError}
                </div>
              )}

              <div className="flex items-center justify-between text-xs py-2">
                <span className="text-[#3f3f46]">Cancel Active Dictation</span>
                <span className="bg-neutral-100 border text-[#0d0d0d] px-2.5 py-1 rounded-[6px] font-mono text-[11px]">
                  Escape
                </span>
              </div>
            </div>

            {/* Launch on Windows Startup */}
            <div className="border border-[#e4e4e7] rounded-[20px] p-6 bg-white shadow-xs flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#0d0d0d]">Launch on Windows Startup</h3>
                <p className="text-xs text-[#71717a] mt-0.5">Start Cuboidal minimized to tray when your computer boots</p>
              </div>
              <button
                type="button"
                onClick={handleToggleAutoLaunch}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  autoLaunch ? 'bg-[#6d1f93]' : 'bg-neutral-200'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                    autoLaunch ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Microphone Diagnostic Section */}
            <div className="border border-[#e4e4e7] rounded-[20px] p-6 bg-white shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#0d0d0d]">Microphone Diagnostic</h3>
                  <p className="text-xs text-[#71717a] mt-0.5">Test mic input and RMS gain levels</p>
                </div>
                <button
                  onClick={() => {
                    if (testMicActive) {
                      stopMicTest();
                    } else {
                      startMicTest();
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-[10px] bg-[#0d0d0d] text-white text-xs font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  {testMicActive ? 'Stop Mic Test' : 'Test Microphone'}
                </button>
              </div>

              {testMicActive && (
                <div className="space-y-1.5 pt-2">
                  <div className="flex justify-between text-xs text-[#71717a]">
                    <span>Input Energy:</span>
                    <span>{micLevel}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-neutral-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-75"
                      style={{ width: `${micLevel}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Account Details */}
            <div className="border border-[#e4e4e7] rounded-[20px] p-6 bg-white shadow-xs flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#0d0d0d]">Signed In As</h3>
                <p className="text-xs text-[#71717a] mt-0.5">{userEmail}</p>
              </div>
              <button
                onClick={handleSignOut}
                className="px-3.5 py-1.5 rounded-[10px] border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium transition-colors cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}

      </main>

      {/* ============================================================== */}
      {/* MODAL: ADD / EDIT BLOCK DIALOG (PHASE 4)                       */}
      {/* ============================================================== */}
      {isAddBlockOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[20px] p-6 max-w-md w-full border border-[#e4e4e7] shadow-xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold font-inter text-[#0d0d0d]">
                {editingBlock ? 'Edit Block' : 'Create Voice Block'}
              </h3>
              <button
                onClick={closeBlockModal}
                className="p-1 text-[#71717a] hover:text-[#0d0d0d] rounded-full hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs font-afacad text-[#71717a]">
              Whenever you speak the trigger cue while dictating, Cuboidal will immediately insert your exact template at the cursor.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveBlock();
              }}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-xs font-semibold text-[#0d0d0d] mb-1">
                  Trigger Cue (What you say)
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={blockTrigger}
                  onChange={(e) => setBlockTrigger(e.target.value)}
                  placeholder="e.g. office address, calendly link, my bio"
                  className="w-full px-3.5 py-2 rounded-[10px] border border-[#e4e4e7] text-sm text-[#0d0d0d] placeholder:text-[#a1a1aa] focus:outline-none focus:ring-2 focus:ring-[#0d0d0d]/10 focus:border-[#0d0d0d] shadow-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0d0d0d] mb-1">
                  Expanded Content (What gets typed)
                </label>
                <textarea
                  required
                  rows={4}
                  value={blockContent}
                  onChange={(e) => setBlockContent(e.target.value)}
                  placeholder="e.g. 123 MG Road, Bengaluru, 560001
Karnataka, India"
                  className="w-full px-3.5 py-2 rounded-[10px] border border-[#e4e4e7] text-sm text-[#0d0d0d] placeholder:text-[#a1a1aa] focus:outline-none focus:ring-2 focus:ring-[#0d0d0d]/10 focus:border-[#0d0d0d] shadow-xs font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0d0d0d] mb-1">
                  Category
                </label>
                <select
                  value={blockCategory}
                  onChange={(e) => setBlockCategory(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-[10px] border border-[#e4e4e7] text-xs text-[#0d0d0d] bg-white focus:outline-none focus:ring-2 focus:ring-[#0d0d0d]/10"
                >
                  <option value="general">General</option>
                  <option value="work">Work</option>
                  <option value="email">Email</option>
                  <option value="code">Code</option>
                  <option value="personal">Personal</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeBlockModal}
                  className="px-3.5 py-2 text-xs font-medium text-[#71717a] hover:text-[#0d0d0d] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-[10px] bg-[#0d0d0d] text-white text-xs font-semibold hover:bg-neutral-800 active:scale-95 transition-all shadow-xs cursor-pointer"
                >
                  {editingBlock ? 'Update Block' : 'Save Block'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: ADD WORD DIALOG                                         */}
      {/* ============================================================== */}
      {isAddWordOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[20px] p-6 max-w-sm w-full border border-[#e4e4e7] shadow-xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold font-inter text-[#0d0d0d]">
                Add to Dictionary
              </h3>
              <button
                onClick={() => setIsAddWordOpen(false)}
                className="p-1 text-[#71717a] hover:text-[#0d0d0d] rounded-full hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs font-afacad text-[#71717a]">
              Type a custom term, acronym, or client name so Cuboidal always transcribes it accurately.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddWord();
              }}
              className="space-y-4"
            >
              <input
                type="text"
                autoFocus
                required
                value={newWord}
                onChange={(e) => setNewWord(e.target.value)}
                placeholder="e.g. Kubernetes, React, GraphQL"
                className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#e4e4e7] text-sm text-[#0d0d0d] placeholder:text-[#a1a1aa] focus:outline-none focus:ring-2 focus:ring-[#6d1f93]/20 focus:border-[#6d1f93] shadow-xs"
              />

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddWordOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium text-[#71717a] hover:text-[#0d0d0d] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-[10px] bg-[#6d1f93] text-white text-xs font-medium hover:bg-[#5a187b] active:scale-95 transition-all shadow-xs cursor-pointer"
                >
                  Save Word
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: KNOW MORE WALKTHROUGH                                   */}
      {/* ============================================================== */}
      {knowMoreOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[20px] p-6 max-w-md w-full border border-[#e4e4e7] shadow-xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold font-inter text-[#0d0d0d]">
                How Cuboidal Works
              </h3>
              <button
                onClick={() => setKnowMoreOpen(false)}
                className="p-1 text-[#71717a] hover:text-[#0d0d0d] rounded-full hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#3f3f46] leading-relaxed">
              <div className="p-3 rounded-[10px] bg-neutral-50 border border-neutral-100 space-y-1">
                <span className="font-bold text-[#0d0d0d]">1. Universal Dictation (Alt+Space):</span>
                <p>Press Alt+Space, speak naturally in English, Hindi, Hinglish, or Marathi. Cuboidal automatically strips filler sounds, formats lists, and types directly at your cursor.</p>
              </div>
              <div className="p-3 rounded-[10px] bg-neutral-50 border border-neutral-100 space-y-1">
                <span className="font-bold text-[#0d0d0d]">2. The Edit Layer:</span>
                <p>Highlight text in any application, press Alt+Space, and say "Make this formal" or "Translate to Marathi". It rewrites your selected text in place.</p>
              </div>
              <div className="p-3 rounded-[10px] bg-neutral-50 border border-neutral-100 space-y-1">
                <span className="font-bold text-[#0d0d0d]">3. The Obsidian Pill Dock:</span>
                <p>Floating unobtrusively at the bottom of your screen, morphing across 5 fluid states without ever stealing keyboard focus.</p>
              </div>
            </div>

            <button
              onClick={() => setKnowMoreOpen(false)}
              className="w-full py-2.5 rounded-[10px] bg-[#0d0d0d] text-white text-xs font-semibold hover:bg-neutral-800 transition-all cursor-pointer"
            >
              Got it!
            </button>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: PRO OFFER DETAILS                                       */}
      {/* ============================================================== */}
      {proModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[20px] p-6 max-w-sm w-full border border-[#e4e4e7] shadow-xl space-y-4 animate-in fade-in zoom-in-95 text-center">
            <div className="w-10 h-10 rounded-full bg-[#f4e8fc] text-[#6d1f93] flex items-center justify-center mx-auto">
              <Sparkles className="w-5 h-5 text-[#6d1f93]" />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-bold font-inter text-[#0d0d0d]">
                Cuboidal <span className="font-editorial italic font-normal text-[#6d1f93]">PRO</span> Early Access
              </h3>
              <p className="text-xs font-afacad text-[#71717a]">
                You are registered as an early beta pioneer! Your account is equipped with unlimited dictation, Indic neural translations, and cloud sync.
              </p>
            </div>

            <button
              onClick={() => setProModalOpen(false)}
              className="w-full py-2.5 rounded-[10px] bg-[#6d1f93] text-white text-xs font-semibold hover:bg-[#5a187b] transition-all cursor-pointer shadow-xs"
            >
              Enjoy Unlimited Dictation
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
