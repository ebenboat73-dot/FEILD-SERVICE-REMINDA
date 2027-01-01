import { AlarmToneId } from '../types';

export const ALARM_TONE_OPTIONS: { id: Exclude<AlarmToneId, 'custom'>; label: string }[] = [
  { id: 'bell', label: 'Classic Bell (Loud)' },
  { id: 'digital', label: 'Digital Alarm Beep' },
  { id: 'radar', label: 'Radar Alert' },
  { id: 'melody', label: 'Morning Melody' },
  { id: 'urgent', label: 'Urgent Two-Tone' },
  { id: 'chime', label: 'Warm Chime' },
];

interface AlarmRuntimeConfig {
  tone: AlarmToneId;
  volume: number; // 0..100
  customAudioUrl: string | null;
}

const config: AlarmRuntimeConfig = {
  tone: 'bell',
  volume: 90,
  customAudioUrl: null,
};

let alarmIntervalId: number | null = null;
let previewTimeoutId: number | null = null;
let audioCtx: AudioContext | null = null;
let customAudioEl: HTMLAudioElement | null = null;
let activeCustomObjectUrl: string | null = null;

export function configureAlarm(opts: {
  tone?: AlarmToneId;
  volume?: number;
  customBlob?: Blob | null;
}) {
  if (opts.tone) {
    config.tone = opts.tone;
  }
  if (typeof opts.volume === 'number' && !Number.isNaN(opts.volume)) {
    config.volume = Math.max(0, Math.min(100, opts.volume));
    if (customAudioEl) {
      customAudioEl.volume = Math.max(0, Math.min(1, config.volume / 100));
    }
  }
  if (opts.customBlob !== undefined) {
    if (activeCustomObjectUrl) {
      URL.revokeObjectURL(activeCustomObjectUrl);
      activeCustomObjectUrl = null;
    }
    if (opts.customBlob) {
      activeCustomObjectUrl = URL.createObjectURL(opts.customBlob);
      config.customAudioUrl = activeCustomObjectUrl;
    } else {
      config.customAudioUrl = null;
    }
  }
}

export function setLiveAlarmVolume(volumePct: number) {
  const clamped = Math.max(0, Math.min(100, volumePct));
  config.volume = clamped;
  if (customAudioEl) {
    customAudioEl.volume = clamped / 100;
  }
}

function getAudioContext(): { ctx: AudioContext; destination: AudioNode } | null {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-12, audioCtx.currentTime);
    compressor.knee.setValueAtTime(18, audioCtx.currentTime);
    compressor.ratio.setValueAtTime(8, audioCtx.currentTime);
    compressor.attack.setValueAtTime(0.003, audioCtx.currentTime);
    compressor.release.setValueAtTime(0.2, audioCtx.currentTime);
    compressor.connect(audioCtx.destination);
    return { ctx: audioCtx, destination: compressor };
  } catch {
    return null;
  }
}

function playOscTone(
  ctx: AudioContext,
  dest: AudioNode,
  opts: {
    freq: number;
    endFreq?: number;
    type: OscillatorType;
    startOffset: number;
    duration: number;
    peakGain: number;
  }
) {
  const now = ctx.currentTime + opts.startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(opts.freq, now);
  if (opts.endFreq) {
    osc.frequency.exponentialRampToValueAtTime(opts.endFreq, now + opts.duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(Math.max(0.0001, opts.peakGain), now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + opts.duration + 0.04);
}

function playSynthesizedPulse(tone: Exclude<AlarmToneId, 'custom'>, volumePct: number) {
  const setup = getAudioContext();
  if (!setup) return;
  const { ctx, destination } = setup;
  const master = Math.max(0, Math.min(1, volumePct / 100));
  if (master <= 0.001) return;

  switch (tone) {
    case 'bell': {
      // Two bright metallic bell rings with strong harmonics
      [0, 0.55].forEach((offset) => {
        playOscTone(ctx, destination, {
          freq: 880,
          type: 'triangle',
          startOffset: offset,
          duration: 0.48,
          peakGain: 0.85 * master,
        });
        playOscTone(ctx, destination, {
          freq: 1760,
          type: 'sine',
          startOffset: offset,
          duration: 0.36,
          peakGain: 0.45 * master,
        });
        playOscTone(ctx, destination, {
          freq: 2637,
          type: 'sine',
          startOffset: offset,
          duration: 0.22,
          peakGain: 0.22 * master,
        });
      });
      break;
    }
    case 'digital': {
      // Classic loud alarm clock quad beep
      [0, 0.16, 0.32, 0.48].forEach((offset) => {
        playOscTone(ctx, destination, {
          freq: 1046.5,
          type: 'square',
          startOffset: offset,
          duration: 0.11,
          peakGain: 0.6 * master,
        });
      });
      break;
    }
    case 'radar': {
      // Crisp rising sonar pings
      [0, 0.4, 0.8].forEach((offset) => {
        playOscTone(ctx, destination, {
          freq: 660,
          endFreq: 1320,
          type: 'sawtooth',
          startOffset: offset,
          duration: 0.26,
          peakGain: 0.55 * master,
        });
      });
      break;
    }
    case 'melody': {
      // Loud upbeat 5-note melody
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99];
      notes.forEach((freq, idx) => {
        playOscTone(ctx, destination, {
          freq,
          type: 'triangle',
          startOffset: idx * 0.13,
          duration: 0.32,
          peakGain: 0.8 * master,
        });
      });
      break;
    }
    case 'urgent': {
      // Alternating high-contrast alarm siren
      [
        { offset: 0, freq: 920 },
        { offset: 0.22, freq: 680 },
        { offset: 0.44, freq: 920 },
        { offset: 0.66, freq: 680 },
      ].forEach(({ offset, freq }) => {
        playOscTone(ctx, destination, {
          freq,
          type: 'sawtooth',
          startOffset: offset,
          duration: 0.2,
          peakGain: 0.58 * master,
        });
      });
      break;
    }
    case 'chime':
    default: {
      // Louder, fuller warm major chord chime
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        playOscTone(ctx, destination, {
          freq,
          type: 'triangle',
          startOffset: idx * 0.12,
          duration: 0.65,
          peakGain: 0.72 * master,
        });
      });
      break;
    }
  }
}

function playCustomAudio(loop: boolean, volumePct: number): boolean {
  if (!config.customAudioUrl) return false;
  try {
    if (customAudioEl) {
      customAudioEl.pause();
      customAudioEl.currentTime = 0;
    }
    customAudioEl = new Audio(config.customAudioUrl);
    customAudioEl.loop = loop;
    customAudioEl.volume = Math.max(0, Math.min(1, volumePct / 100));
    void customAudioEl.play().catch(() => {
      // Fallback to built-in bell if playback is blocked
      playSynthesizedPulse('bell', volumePct);
    });
    return true;
  } catch {
    return false;
  }
}

function triggerVibration() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([300, 120, 300]);
    }
  } catch {
    // Ignore vibration errors
  }
}

function getPulseIntervalMs(tone: AlarmToneId): number {
  if (tone === 'digital' || tone === 'urgent') return 1400;
  if (tone === 'radar') return 1600;
  return 2000;
}

export function startAlarmSound() {
  stopAlarmSound();
  triggerVibration();

  if (config.tone === 'custom' && config.customAudioUrl) {
    const started = playCustomAudio(true, config.volume);
    if (started) {
      alarmIntervalId = window.setInterval(triggerVibration, 2200);
      return;
    }
  }

  const effectiveTone = config.tone === 'custom' ? 'bell' : config.tone;
  playSynthesizedPulse(effectiveTone, config.volume);
  alarmIntervalId = window.setInterval(() => {
    playSynthesizedPulse(effectiveTone, config.volume);
    triggerVibration();
  }, getPulseIntervalMs(effectiveTone));
}

export function playReminderChime() {
  if (config.tone === 'custom' && config.customAudioUrl) {
    const started = playCustomAudio(false, config.volume);
    if (started) {
      if (previewTimeoutId !== null) window.clearTimeout(previewTimeoutId);
      previewTimeoutId = window.setTimeout(() => {
        if (customAudioEl && !customAudioEl.loop) {
          customAudioEl.pause();
          customAudioEl.currentTime = 0;
        }
      }, 4500);
      return;
    }
  }
  const effectiveTone = config.tone === 'custom' ? 'bell' : config.tone;
  playSynthesizedPulse(effectiveTone, config.volume);
}

export function previewAlarmTone(tone?: AlarmToneId, volumePct?: number, onEnded?: () => void) {
  stopAlarmSound();
  const useTone = tone ?? config.tone;
  const useVolume = volumePct ?? config.volume;

  if (useTone === 'custom' && config.customAudioUrl) {
    const started = playCustomAudio(false, useVolume);
    if (started) {
      if (previewTimeoutId !== null) window.clearTimeout(previewTimeoutId);
      previewTimeoutId = window.setTimeout(() => {
        stopAlarmSound();
        onEnded?.();
      }, 5000);
      return;
    }
  }

  const effectiveTone = useTone === 'custom' ? 'bell' : useTone;
  playSynthesizedPulse(effectiveTone, useVolume);
  previewTimeoutId = window.setTimeout(() => {
    onEnded?.();
  }, 1300);
}

export function stopAlarmSound() {
  if (alarmIntervalId !== null) {
    window.clearInterval(alarmIntervalId);
    alarmIntervalId = null;
  }
  if (previewTimeoutId !== null) {
    window.clearTimeout(previewTimeoutId);
    previewTimeoutId = null;
  }
  if (customAudioEl) {
    try {
      customAudioEl.pause();
      customAudioEl.currentTime = 0;
    } catch {
      // Ignore pause errors
    }
    customAudioEl = null;
  }
}

export function getNotificationPermissionStatus(): NotificationPermission | 'unsupported' {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export interface LocalNotificationOptions {
  tag?: string;
  url?: string;
  requireInteraction?: boolean;
}

export function showLocalNotification(
  title: string,
  body: string,
  opts?: LocalNotificationOptions
) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

  const tag = opts?.tag ?? `fs-reminder-${Date.now()}`;
  const swOptions: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag,
    renotify: true,
    requireInteraction: opts?.requireInteraction ?? false,
    vibrate: [250, 120, 250],
    data: { url: opts?.url ?? '/' },
  };

  // Prefer Service Worker showNotification — required on Android Chrome / mobile PWAs
  // so alerts appear as real system notifications on the phone.
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistration().then(
      (reg) => {
        if (reg && typeof reg.showNotification === 'function') {
          return reg.showNotification(title, swOptions).catch(() => {
            try {
              new Notification(title, { body, icon: '/pwa-192x192.png', tag });
            } catch {
              // Ignore if blocked in embedded preview iframe
            }
          });
        }
        try {
          new Notification(title, { body, icon: '/pwa-192x192.png', tag });
        } catch {
          // Ignore if blocked in embedded preview iframe
        }
      },
      () => {
        try {
          new Notification(title, { body, icon: '/pwa-192x192.png', tag });
        } catch {
          // Ignore if blocked in embedded preview iframe
        }
      }
    );
    return;
  }

  try {
    new Notification(title, { body, icon: '/pwa-192x192.png', tag });
  } catch {
    // Ignore if notifications blocked inside iframe
  }
}
