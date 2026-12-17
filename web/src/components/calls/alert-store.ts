'use client';

/**
 * Per-booking reminder state kept in localStorage: dismissed popups, snooze deadlines and
 * whether the creator already opened the lobby. A window event keeps open components in sync.
 */
const KEY = 'slotly:call-alerts';
const EVENT = 'slotly:call-alerts';

export interface AlertState {
  dismissed: Record<string, number>;
  snoozedUntil: Record<string, number>;
  lobbyOpened: Record<string, number>;
}

const empty = (): AlertState => ({ dismissed: {}, snoozedUntil: {}, lobbyOpened: {} });

export function readAlerts(): AlertState {
  if (typeof window === 'undefined') return empty();
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return empty();
  }
}

function write(update: (s: AlertState) => void) {
  const s = readAlerts();
  update(s);
  // Forget entries older than two days
  const cutoff = Date.now() - 2 * 86400_000;
  for (const map of [s.dismissed, s.lobbyOpened])
    for (const [k, v] of Object.entries(map)) if (v < cutoff) delete map[k];
  for (const [k, v] of Object.entries(s.snoozedUntil)) if (v < cutoff) delete s.snoozedUntil[k];
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked */
  }
  window.dispatchEvent(new Event(EVENT));
}

export const dismissAlert = (id: string) => write((s) => void (s.dismissed[id] = Date.now()));
export const snoozeAlert = (id: string, ms: number) =>
  write((s) => void (s.snoozedUntil[id] = Date.now() + ms));
export const markLobbyOpened = (id: string) => write((s) => void (s.lobbyOpened[id] = Date.now()));

export function onAlertsChange(fn: () => void) {
  const handler = (e: Event) => {
    if (e instanceof StorageEvent && e.key !== KEY) return;
    fn();
  };
  window.addEventListener(EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

/** A soft two-note chime via Web Audio (silently skipped if the browser blocks audio). */
export function playChime() {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
    setTimeout(() => void ctx.close(), 1000);
  } catch {
    /* audio unavailable */
  }
}
