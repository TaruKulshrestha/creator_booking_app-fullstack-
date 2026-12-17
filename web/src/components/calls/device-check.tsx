'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Mic, MicOff, VideoOff } from 'lucide-react';
import { Button } from '@/components/ui';

/** Optional camera preview and microphone level meter, so creators can check devices before joining. */
export function DeviceCheck({ audioOnly }: { audioOnly?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const [state, setState] = useState<'idle' | 'starting' | 'on' | 'error'>('idle');
  const [error, setError] = useState('');
  const [level, setLevel] = useState(0);

  const stop = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLevel(0);
    setState('idle');
  };

  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  const start = async () => {
    setState('starting');
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: !audioOnly });
      streamRef.current = stream;
      if (videoRef.current && !audioOnly) videoRef.current.srcObject = stream;
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(buf);
        setLevel(Math.min(1, buf.reduce((a, b) => a + b, 0) / buf.length / 80));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
      setState('on');
    } catch (err) {
      setError(
        (err as Error).name === 'NotAllowedError'
          ? 'Permission denied. Allow camera and microphone access in your browser settings.'
          : 'No camera or microphone found.',
      );
      setState('error');
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-900">
            {audioOnly ? 'Microphone check' : 'Camera and mic check'}
          </p>
          <p className="text-xs text-slate-500">Optional. Nothing is recorded or sent.</p>
        </div>
        {state === 'on' ? (
          <Button variant="secondary" size="sm" onClick={stop}>
            Stop
          </Button>
        ) : (
          <Button variant="secondary" size="sm" onClick={start} loading={state === 'starting'}>
            {audioOnly ? (
              <Mic className="h-4 w-4" aria-hidden />
            ) : (
              <Camera className="h-4 w-4" aria-hidden />
            )}{' '}
            Test
          </Button>
        )}
      </div>
      {!audioOnly && (
        <div className="mt-3 flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-slate-900">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={state === 'on' ? 'h-full w-full -scale-x-100 object-cover' : 'hidden'}
          />
          {state !== 'on' && <VideoOff className="h-8 w-8 text-slate-600" aria-hidden />}
        </div>
      )}
      <div className="mt-3 flex items-center gap-2">
        {state === 'on' ? (
          <Mic className="h-4 w-4 text-emerald-600" aria-hidden />
        ) : (
          <MicOff className="h-4 w-4 text-slate-500" aria-hidden />
        )}
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"
          role="meter"
          aria-label="Microphone level"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(level * 100)}
        >
          <div
            className="h-full rounded-full bg-emerald-500 transition-[width] duration-75"
            style={{ width: `${Math.round(level * 100)}%` }}
          />
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
