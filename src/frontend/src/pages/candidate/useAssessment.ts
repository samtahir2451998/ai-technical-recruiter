import { useCallback, useEffect, useRef, useState } from 'react';
import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr';
import { api, ApiError, type Assessment } from '../../lib/api';

const base = (import.meta.env.VITE_PUBLIC_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

/**
 * Loads the assessment and keeps it fresh (P04-08): a SignalR "changed" ping triggers a reload; if live updates are not
 * available, it polls every 4 s while the Interview Agent is writing a question. All state comes from the server, so a
 * reload or a new device resumes exactly where the candidate left off (P04-10).
 */
export function useAssessment() {
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const hub = useRef<HubConnection | null>(null);

  const reload = useCallback(async () => {
    try {
      setAssessment(await api.get<Assessment>('/api/v1/candidate/assessment'));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Connection lost. Your answers are saved; we will keep trying.');
    }
  }, []);

  useEffect(() => {
    void reload();
    const connection = new HubConnectionBuilder()
      .withUrl(base + '/hubs/assessment', { withCredentials: true })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.None)
      .build();
    connection.on('changed', () => void reload());
    connection.onreconnected(() => {
      setLive(true);
      void reload(); // catch up on anything missed while offline
    });
    connection.onreconnecting(() => setLive(false));
    connection.start().then(() => setLive(true), () => setLive(false));
    hub.current = connection;
    return () => {
      void connection.stop();
    };
  }, [reload]);

  // Fallback: poll while a question is being written, or while offline.
  const waiting = assessment?.items.some((i) => i.status === 'Generating') ?? false;
  useEffect(() => {
    if (live && !waiting) return;
    if (!assessment?.started || assessment.state === 'Completed') return;
    const id = window.setInterval(() => void reload(), 4000);
    return () => window.clearInterval(id);
  }, [live, waiting, assessment?.started, assessment?.state, reload]);

  return { assessment, setAssessment, error, setError, reload, live };
}
