'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot, Loader2, MessageSquare, Send,
  ShieldCheck, Sparkles, Languages, Trash2, Volume2, VolumeX, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ProctorPanel } from '@/components/class-proctor';
import GlyphMoundVoiceInput, { type GlyphMoundVariant } from '@/components/ui/glyph-mound-voice-input';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/auth-context';
import type { Action, Dashboard } from '@/lib/classroom';
import type { ProctorSnapshot } from '@/app/api/tech-bot/route';

type LangCode = 'en' | 'hi' | 'te' | 'ta';

type Message = {
  id: string;
  content: string;
  sender: 'user' | 'bot';
  provider?: string;
  elapsed?: number;
  proctor?: ProctorSnapshot | null;
};

const demo = process.env.NEXT_PUBLIC_LEARNING_DEMO === '1';

const LANGUAGES: { code: LangCode; name: string; nativeName: string; locale: string }[] = [
  { code: 'en', name: 'English', nativeName: 'English', locale: 'en-US' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिंदी', locale: 'hi-IN' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', locale: 'te-IN' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', locale: 'ta-IN' },
];

const WELCOME: Record<LangCode, string> = {
  en: "Hi! I'm Techie, powered locally by Ollama. Ask any tech, coding, or proctoring question — type or tap the mic to speak.",
  hi: 'नमस्ते! मैं टेकी हूं (Ollama लोकल AI)। कोई भी टेक, कोडिंग या प्रॉक्टरिंग सवाल पूछें — टाइप करें या माइक दबाकर बोलें।',
  te: 'హాయ్! నేను టెకీని (Ollama లోకల్ AI). టెక్, కోడింగ్ లేదా ప్రాక్టరింగ్ ప్రశ్నలు అడగండి — టైప్ చేయండి లేదా మైక్ నొక్కి మాట్లాడండి.',
  ta: 'வணக்கம்! நான் டெக்கி (Ollama லோக்கல் AI). தொழில்நுட்பம், கோடிங் அல்லது ப்ராக்டரிங் கேள்விகளை கேளுங்கள் — டைப் செய்யவும் அல்லது மைக் அழுத்தி பேசவும்.',
};

const PLACEHOLDER: Record<LangCode, string> = {
  en: 'Ask Ollama anything or tap the mic…',
  hi: 'कुछ भी पूछें या माइक दबाएं…',
  te: 'ఏదైనా అడగండి లేదా మైక్ నొక్కండి…',
  ta: 'எதையும் கேளுங்கள் அல்லது மைக் அழுத்தவும்…',
};

const THINKING: Record<LangCode, string> = {
  en: 'Thinking with Ollama…',
  hi: 'Ollama सोच रहा है…',
  te: 'Ollama ఆలోచిస్తోంది…',
  ta: 'Ollama யோசிக்கிறது…',
};

const QUICK_PROMPTS: { label: string; prompt: string; includeProctor?: boolean }[] = [
  { label: 'Proctoring summary', prompt: 'Summarize the live proctoring KPIs and student integrity status.', includeProctor: true },
  { label: 'Who got flagged?', prompt: 'Which students are Watch or Flagged for tab switches, fullscreen exits, or disqualifications?', includeProctor: true },
  { label: 'Quiz rules', prompt: 'Explain how Devly proctored quiz restrictions and the 3-strike limit work.' },
  { label: 'Explain closures', prompt: 'Explain JavaScript closures with a short example.' },
];

interface SpeechRecEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}
interface SpeechRecInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecEvent) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecCtor = new () => SpeechRecInstance;

function getSpeechCtor(): SpeechRecCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function TechNewsBot() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'proctoring'>('chat');

  // Chat state
  const [messages, setMessages] = useState<Message[]>([]);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<LangCode>('en');
  const [activeModel, setActiveModel] = useState<string>('Ollama');
  const [isListening, setIsListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [moundVariant, setMoundVariant] = useState<GlyphMoundVariant>('glyph');

  // Classroom Proctoring state (staff/admin only)
  const [classState, setClassState] = useState<Dashboard>();
  const [classBusy, setClassBusy] = useState(false);
  const [classError, setClassError] = useState('');

  const recRef = useRef<SpeechRecInstance | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<Message[]>([]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    setSpeechSupported(Boolean(getSpeechCtor()));
  }, []);

  useEffect(() => {
    if (!user && !demo) return;
    setMessages([{ id: 'welcome-' + selectedLanguage, sender: 'bot', content: WELCOME[selectedLanguage] }]);
  }, [selectedLanguage, user]);

  useEffect(() => {
    if (open && activeTab === 'chat') {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, open, activeTab]);

  useEffect(() => {
    return () => {
      recRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Load classroom proctoring state when signed in (powers live badge + full Proctoring tab)
  const loadClassroom = useCallback(
    async (roomId?: string, action?: Action) => {
      if (!user && !demo) return false;
      setClassBusy(true);
      setClassError('');
      try {
        const params = new URLSearchParams({ view: 'classroom' });
        if (demo) params.set('as', 'admin');
        if (roomId) params.set('room', roomId);
        const headers = new Headers({ 'Content-Type': 'application/json' });
        if (user) headers.set('Authorization', 'Bearer ' + (await user.getIdToken()));
        const res = await fetch('/api/learn/history?' + params.toString(), {
          headers,
          method: action ? 'POST' : 'GET',
          body: action ? JSON.stringify(action) : undefined,
          cache: 'no-store',
        });
        if (res.status === 204 || res.status === 401 || res.status === 403) {
          setClassState(undefined);
          return false;
        }
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          setClassError(data?.error ?? 'Could not load proctoring data.');
          return false;
        }
        const next: Dashboard = await res.json();
        setClassState(next);
        return true;
      } catch {
        setClassError('Could not reach classroom database.');
        return false;
      } finally {
        setClassBusy(false);
      }
    },
    [user]
  );

  // Fetch on open & on sign-in so badge count is live
  useEffect(() => {
    if (!user && !demo) return;
    void loadClassroom();
  }, [user, loadClassroom]);

  useEffect(() => {
    if (open && (user || demo)) {
      void loadClassroom(classState?.selected);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const managedRooms = useMemo(
    () => (classState?.classes ?? []).filter((c) => c.manages),
    [classState]
  );
  const activeRoom = useMemo(() => {
    if (!managedRooms.length) return undefined;
    return managedRooms.find((c) => c.id === classState?.selected) ?? managedRooms[0];
  }, [managedRooms, classState?.selected]);
  const isStaff = Boolean(activeRoom);
  const totalFlags = useMemo(
    () => (classState?.proctorSummary ?? []).reduce((acc, r) => acc + r.totalFlags, 0),
    [classState]
  );

  // Safety: never leave non-staff on Proctoring tab
  useEffect(() => {
    if (!isStaff && activeTab === 'proctoring') {
      setActiveTab('chat');
    }
  }, [isStaff, activeTab]);

  const speak = useCallback(
    (id: string, text: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      if (speakingId === id) {
        window.speechSynthesis.cancel();
        setSpeakingId(null);
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = LANGUAGES.find((l) => l.code === selectedLanguage)?.locale ?? 'en-US';
      utter.onend = () => setSpeakingId(null);
      utter.onerror = () => setSpeakingId(null);
      setSpeakingId(id);
      window.speechSynthesis.speak(utter);
    },
    [selectedLanguage, speakingId]
  );

  const sendMessage = useCallback(
    async (rawText: string, includeProctor = false) => {
      const text = rawText.trim();
      if (!text || isLoading) return;

      const userMsg: Message = { id: 'u-' + Date.now(), sender: 'user', content: text };
      setMessages((prev) => [...prev, userMsg]);
      setQuery('');
      setIsLoading(true);

      try {
        const headers = new Headers({ 'Content-Type': 'application/json' });
        if (user) headers.set('Authorization', 'Bearer ' + (await user.getIdToken()));
        const history = messagesRef.current
          .filter((m) => !m.id.startsWith('welcome-'))
          .slice(-6)
          .map((m) => ({ sender: m.sender, text: m.content.slice(0, 600) }));

        const res = await fetch('/api/tech-bot', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            message: text,
            language: selectedLanguage,
            history,
            includeProctor,
          }),
          cache: 'no-store',
        });

        const data = await res.json().catch(() => null);
        if (!res.ok) {
          const errMsg = data?.error ?? 'Could not reach Ollama right now.';
          toast({ variant: 'destructive', title: 'Techie', description: errMsg });
          setMessages((prev) => [
            ...prev,
            { id: 'b-err-' + Date.now(), sender: 'bot', content: errMsg },
          ]);
          return;
        }

        const botId = 'b-' + Date.now();
        if (data?.provider) setActiveModel(data.provider);
        setMessages((prev) => [
          ...prev,
          {
            id: botId,
            sender: 'bot',
            content: data.reply,
            provider: data.provider,
            elapsed: data.elapsed,
            proctor: data.proctorSnapshot ?? null,
          },
        ]);

        // Keep proctoring tab fresh if the query pulled live data
        if (data?.proctorSnapshot) {
          void loadClassroom(activeRoom?.id);
        }

        if (autoSpeak && data?.reply) {
          speak(botId, data.reply);
        }
      } catch {
        toast({
          variant: 'destructive',
          title: 'Network error',
          description: 'Could not reach /api/tech-bot. Check that Devly and Ollama are running.',
        });
      } finally {
        setIsLoading(false);
      }
    },
    [activeRoom?.id, autoSpeak, isLoading, loadClassroom, selectedLanguage, speak, toast, user]
  );

  const toggleMic = async () => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      toast({
        variant: 'destructive',
        title: 'Microphone unavailable',
        description: 'Voice input requires Chrome, Edge, or Safari (Web Speech API).',
      });
      return;
    }

    if (isListening) {
      recRef.current?.stop();
      setIsListening(false);
      return;
    }

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        toast({
          variant: 'destructive',
          title: 'Microphone permission needed',
          description:
            name === 'NotAllowedError'
              ? 'Blocked — click the lock/sliders icon in your address bar → Microphone → Allow, then reload.'
              : name === 'NotFoundError'
                ? 'No microphone device detected.'
                : 'Could not access microphone. Check browser and Windows privacy settings.',
        });
        return;
      }
    }

    try {
      const rec = new Ctor();
      rec.lang = LANGUAGES.find((l) => l.code === selectedLanguage)?.locale ?? 'en-US';
      rec.interimResults = true;
      rec.continuous = false;

      let finalTranscript = '';

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalTranscript += piece;
          else interim += piece;
        }
        setQuery((finalTranscript + interim).trimStart());
      };

      rec.onerror = (ev) => {
        setIsListening(false);
        if (ev.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
          toast({
            variant: 'destructive',
            title: 'Voice error',
            description:
              ev.error === 'not-allowed'
                ? 'Microphone permission denied. Allow mic access in your browser.'
                : `Speech recognition error: ${ev.error}`,
          });
        }
      };

      rec.onend = () => {
        setIsListening(false);
        const spoken = finalTranscript.trim();
        if (spoken) {
          setActiveTab('chat');
          void sendMessage(spoken);
        }
      };

      recRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      toast({
        variant: 'destructive',
        title: 'Microphone failed',
        description: 'Could not start speech recognition.',
      });
    }
  };

  const clearChat = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
    }
    setMessages([{ id: 'welcome-' + Date.now(), sender: 'bot', content: WELCOME[selectedLanguage] }]);
  };

  if (!user && !demo) return null;

  return (
    <>
      {/* Floating high-contrast trigger button */}
      <div className="fixed bottom-6 right-6 z-50">
        <div className="relative">
          <Button
            size="lg"
            onClick={() => setOpen((v) => !v)}
            className="rounded-full h-14 w-14 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 border border-white/25 dark:border-zinc-900/20 shadow-[0_12px_36px_-8px_rgba(0,0,0,0.65)] dark:shadow-[0_12px_36px_-8px_rgba(255,255,255,0.22)] hover:scale-105 transition-all duration-200"
            aria-label="Open Devly Techie Bot"
          >
            {open ? <X className="h-6 w-6 stroke-[2.2]" /> : <Bot className="h-6 w-6 stroke-[2.2]" />}
          </Button>
          {!open && isStaff && totalFlags > 0 && (
            <span className="pointer-events-none absolute -top-1 -right-1 rounded-full border border-amber-500/60 bg-amber-500 text-zinc-950 px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums shadow-md">
              {totalFlags > 99 ? '99+' : totalFlags}
            </span>
          )}
        </div>
      </div>

      {/* Expandable monochrome glassmorphism drawer matching Classroom Proctoring UI */}
      {open && (
        <div
          className={cn(
            'fixed bottom-24 right-4 sm:right-6 z-50 flex flex-col rounded-2xl glass-modal overflow-hidden shadow-2xl transition-all duration-200',
            'max-h-[calc(100vh-7.5rem)] w-[calc(100vw-2rem)]',
            activeTab === 'proctoring' ? 'sm:w-[min(58rem,calc(100vw-3rem))] h-[42rem]' : 'sm:w-[30rem] h-[37rem]'
          )}
        >
          {/* Unified Header + Tab Bar */}
          <header className="px-4 pt-3.5 pb-0 border-b border-zinc-500/20 dark:border-white/10 bg-zinc-900/5 dark:bg-white/[0.04] backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="h-4 w-4 shrink-0" />
                <h3 className="font-semibold text-sm truncate">Techie</h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-zinc-500/25 dark:border-white/15 bg-background/50 text-muted-foreground truncate max-w-[130px]">
                  {activeModel}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {activeTab === 'chat' && (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title={autoSpeak ? 'Auto read-aloud ON' : 'Auto read-aloud OFF'}
                      aria-label="Toggle voice output"
                      onClick={() => {
                        if (autoSpeak && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                          window.speechSynthesis.cancel();
                          setSpeakingId(null);
                        }
                        setAutoSpeak((v) => !v);
                      }}
                    >
                      {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-muted-foreground" />}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title="Clear chat"
                      aria-label="Clear chat"
                      onClick={clearChat}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                    <Select value={selectedLanguage} onValueChange={(v) => setSelectedLanguage(v as LangCode)}>
                      <SelectTrigger className="w-[6.2rem] h-7 text-[11px] glass-input px-2">
                        <Languages className="h-3 w-3 mr-1 shrink-0" />
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LANGUAGES.map((lang) => (
                          <SelectItem key={lang.code} value={lang.code} className="text-xs">
                            <span className="font-medium">{lang.nativeName}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </>
                )}

                {activeTab === 'proctoring' && managedRooms.length > 1 && (
                  <select
                    aria-label="Select class"
                    className="h-7 rounded-lg glass-input px-2 text-xs max-w-[180px]"
                    value={activeRoom?.id ?? ''}
                    disabled={classBusy}
                    onChange={(e) => void loadClassroom(e.target.value)}
                  >
                    {managedRooms.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  aria-label="Close Techie"
                  onClick={() => setOpen(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Tabs matching Admin/Faculty Classroom Proctoring */}
            <div className="flex gap-1 overflow-x-auto">
              <button
                type="button"
                aria-pressed={activeTab === 'chat'}
                onClick={() => setActiveTab('chat')}
                className="py-2 px-3 font-semibold text-xs border-b-2 border-transparent text-muted-foreground aria-pressed:text-foreground aria-pressed:border-zinc-900 dark:aria-pressed:border-zinc-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Chat &amp; Voice
              </button>

              {isStaff && (
                <button
                  type="button"
                  aria-pressed={activeTab === 'proctoring'}
                  onClick={() => {
                    setActiveTab('proctoring');
                    void loadClassroom(activeRoom?.id);
                  }}
                  className="py-2 px-3 font-semibold text-xs border-b-2 border-transparent text-muted-foreground aria-pressed:text-foreground aria-pressed:border-zinc-900 dark:aria-pressed:border-zinc-200 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Proctoring
                  {totalFlags > 0 && (
                    <span className="rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums">
                      {totalFlags}
                    </span>
                  )}
                </button>
              )}
            </div>
          </header>

          {/* Body: Chat Tab */}
          {activeTab === 'chat' && (
            <>
              <div className="flex gap-1.5 overflow-x-auto px-4 py-2 border-b border-zinc-500/15 dark:border-white/5 shrink-0">
                {QUICK_PROMPTS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void sendMessage(chip.prompt, chip.includeProctor)}
                    className="whitespace-nowrap text-[11px] px-2.5 py-1 rounded-full glass-pill hover:bg-zinc-900/10 dark:hover:bg-white/10 transition-colors disabled:opacity-50"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <ScrollArea className="flex-1 px-4 py-3">
                <div className="space-y-3.5">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={cn('flex items-start gap-2.5', message.sender === 'user' ? 'justify-end' : '')}
                    >
                      {message.sender === 'bot' && (
                        <Avatar className="h-7 w-7 shrink-0 border border-zinc-500/20 dark:border-white/15">
                          <AvatarFallback className="bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950">
                            <Bot className="h-3.5 w-3.5" />
                          </AvatarFallback>
                        </Avatar>
                      )}
                      <div
                        className={cn(
                          'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words',
                          message.sender === 'user'
                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 rounded-tr-sm'
                            : 'glass-panel rounded-tl-sm'
                        )}
                      >
                        <p className="whitespace-pre-wrap">{message.content}</p>

                        {message.proctor && isStaff && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('proctoring');
                              void loadClassroom(activeRoom?.id);
                            }}
                            className="mt-2.5 w-full rounded-xl border border-zinc-500/25 dark:border-white/15 bg-black/5 dark:bg-black/30 hover:bg-black/10 dark:hover:bg-white/10 px-3 py-2 text-left text-xs transition-colors flex items-center justify-between gap-2"
                          >
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              View full Proctoring dashboard ({message.proctor.totalViolations} flags)
                            </span>
                            <span className="text-[10px] text-muted-foreground">Open tab →</span>
                          </button>
                        )}

                        {message.sender === 'bot' && (
                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                            <span>
                              {message.provider
                                ? `${message.provider}${message.elapsed ? ` · ${(message.elapsed / 1000).toFixed(1)}s` : ''}`
                                : 'Local AI'}
                            </span>
                            <button
                              type="button"
                              onClick={() => speak(message.id, message.content)}
                              className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
                              aria-label="Read reply aloud"
                            >
                              {speakingId === message.id ? (
                                <>
                                  <VolumeX className="h-3 w-3" /> Stop
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3 w-3" /> Listen
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {isLoading && (
                    <div className="flex items-start gap-2.5">
                      <Avatar className="h-7 w-7 border border-zinc-500/20 dark:border-white/15">
                        <AvatarFallback className="bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950">
                          <Bot className="h-3.5 w-3.5" />
                        </AvatarFallback>
                      </Avatar>
                      <div className="glass-panel rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-sm flex items-center gap-2 text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>{THINKING[selectedLanguage]}</span>
                      </div>
                    </div>
                  )}
                  <div ref={endRef} />
                </div>
              </ScrollArea>

              <div className="p-3 border-t border-zinc-500/20 dark:border-white/10 bg-zinc-900/5 dark:bg-white/[0.03] shrink-0 space-y-2">
                <GlyphMoundVoiceInput
                  embedded
                  liveMode
                  variant={moundVariant}
                  isListening={isListening}
                  isThinking={isLoading}
                  liveTranscript={query}
                  placeholder={PLACEHOLDER[selectedLanguage]}
                  listeningLabel="Listening…"
                  disabled={false}
                  onMicClick={() => void toggleMic()}
                  onInputChange={setQuery}
                  onInputSubmit={() => void sendMessage(query)}
                />
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-1">
                    {(['glyph', 'dots'] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setMoundVariant(v)}
                        className={cn(
                          'text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border transition-colors',
                          moundVariant === v
                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 border-transparent font-semibold'
                            : 'border-zinc-500/25 text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 px-3 rounded-full text-xs"
                    disabled={isLoading || !query.trim()}
                    onClick={() => void sendMessage(query)}
                  >
                    <Send className="h-3 w-3 mr-1" /> Send
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* Body: Identical full Admin/Faculty Proctoring Dashboard */}
          {activeTab === 'proctoring' && isStaff && activeRoom && classState && (
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {classError && (
                <p role="alert" className="mb-4 p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-xs text-red-600 dark:text-red-400">
                  {classError}
                </p>
              )}
              <ProctorPanel
                room={activeRoom}
                state={classState}
                busy={classBusy}
                submit={(action) => loadClassroom(activeRoom.id, action)}
                refresh={() => void loadClassroom(activeRoom.id)}
              />
            </div>
          )}
        </div>
      )}
    </>
  );
}
