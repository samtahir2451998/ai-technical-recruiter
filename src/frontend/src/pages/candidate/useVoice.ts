import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/api';

const base = (import.meta.env.VITE_PUBLIC_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const MODE_KEY = 'aitr.answerMode';

/** Hands-free turn-taking (voice interview). Values chosen for natural speech; tune with pilot feedback. */
export const VOICE = {
  endOfTurnSilenceMs: 2500, // the candidate stopped talking for this long → their turn is over
  noSpeechTimeoutMs: 30000, // nothing said at all → stop listening and offer typing
  maxTurnSeconds: 180,
  autoSendSeconds: 3, // time to tap "Edit" before a clear transcript is sent
  minLevel: 0.02, // floor for the speech detector (RMS); raised automatically in noisy rooms
  maxLevel: 0.06, // the detector never needs louder than this, even if the room check heard speech or an echo
};

export type AnswerMode = 'voice' | 'typing';

export function loadAnswerMode(): AnswerMode | null {
  try {
    const v = localStorage.getItem(MODE_KEY);
    return v === 'voice' || v === 'typing' ? v : null;
  } catch {
    return null;
  }
}

export function saveAnswerMode(mode: AnswerMode) {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    /* not remembered — the page still works */
  }
}

export const voiceSupported = () =>
  typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined' && typeof AudioContext !== 'undefined';

/**
 * P04-07: the Interview Agent speaks with the browser's built-in voice (free, no download, many languages).
 * The question text on screen is the caption. Resolves when speaking ends (or at once when speech is unavailable).
 */
export function speak(text: string): Promise<void> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return Promise.resolve();
  return new Promise((resolve) => {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.98;
    const done = () => resolve();
    u.onend = done;
    u.onerror = done;
    window.speechSynthesis.speak(u);
    window.setTimeout(done, Math.min(60000, 2000 + text.length * 90)); // safety net if the browser never reports the end
  });
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}

export interface Transcript {
  text: string;
  confidence: number;
  lowConfidence: boolean;
  language: string | null;
}

export type ListenState = 'idle' | 'listening' | 'hearing' | 'transcribing';

/**
 * P04-06 hands-free listening: opens the microphone, detects speech and the end of the candidate's turn (silence),
 * records only that turn, sends it to our server to be turned into text (audio is not kept) and returns the transcript.
 * The microphone closes as soon as the turn ends.
 */
export function useListener() {
  const [state, setState] = useState<ListenState>('idle');
  const [level, setLevel] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const stopRef = useRef<((reason: 'done' | 'cancel') => void) | null>(null);

  const cancel = useCallback(() => stopRef.current?.('cancel'), []);
  const finish = useCallback(() => stopRef.current?.('done'), []);
  useEffect(() => cancel, [cancel]);

  /** Listens for one answer. Resolves with the transcript, or null if cancelled or nothing was said. */
  const listen = useCallback(async (itemId: string): Promise<Transcript | null> => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const type = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

    const samples = new Float32Array(analyser.fftSize);
    const started = performance.now();
    let noiseSum = 0;
    let noiseFrames = 0;
    let heardSpeech = false;
    let lastSpeech = started;
    setState('listening');
    setSeconds(0);
    recorder.start(250);

    type Outcome = 'done' | 'cancel' | 'silent';
    const outcome = await new Promise<Outcome>((resolve) => {
      let settled = false;
      let tick = 0;
      const end = (r: Outcome) => {
        if (settled) return;
        settled = true;
        window.clearInterval(tick);
        stopRef.current = null;
        resolve(r);
      };
      stopRef.current = end; // "I'm done" / cancel from the page
      tick = window.setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const v of samples) sum += v * v;
        const rms = Math.sqrt(sum / samples.length);
        const now = performance.now();
        if (now - started < 600) { // calibrate to the room first (average, so speaking straight away cannot set the bar too high)
          noiseSum += rms;
          noiseFrames++;
        }
        const noiseFloor = noiseFrames ? noiseSum / noiseFrames : 0;
        const threshold = Math.min(VOICE.maxLevel, Math.max(VOICE.minLevel, noiseFloor * 2.5));
        setLevel(Math.min(1, rms / (threshold * 4)));
        setSeconds(Math.floor((now - started) / 1000));
        if (rms > threshold) {
          if (!heardSpeech) setState('hearing');
          heardSpeech = true;
          lastSpeech = now;
        }
        if (heardSpeech && now - lastSpeech > VOICE.endOfTurnSilenceMs) end('done');
        else if (!heardSpeech && now - started > VOICE.noSpeechTimeoutMs) end('silent');
        else if (now - started > VOICE.maxTurnSeconds * 1000) end('done');
      }, 100);
    });
    const blob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
      recorder.stop();
    });
    stream.getTracks().forEach((t) => t.stop()); // microphone off as soon as the turn ends
    void ctx.close();
    setLevel(0);
    // "I'm done" always sends what was recorded: the candidate knows they spoke even if the detector missed it.
    const recordedMs = performance.now() - started;
    if (outcome === 'cancel' || outcome === 'silent' || (!heardSpeech && recordedMs < 1000)) {
      setState('idle');
      return null;
    }

    setState('transcribing');
    try {
      const res = await fetch(`${base}/api/v1/candidate/assessment/items/${itemId}/transcribe`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': blob.type || 'audio/webm', 'X-AITR-CSRF': '1', Accept: 'application/json' },
        body: blob,
      });
      const data = res.headers.get('content-type')?.includes('json') ? await res.json() : undefined;
      if (!res.ok) throw new ApiError(res.status, data?.detail ?? 'We could not turn that into text. Please type your answer.');
      return data as Transcript;
    } finally {
      setState('idle');
    }
  }, []);

  return { state, level, seconds, listen, finish, cancel };
}
