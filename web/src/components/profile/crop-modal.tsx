'use client';

import { useCallback, useState } from 'react';
import Cropper, { type Area } from 'react-easy-crop';
import { AlertTriangle, Minus, Plus } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import { cropToBlob } from '@/lib/crop';
import { errorMessage, ApiError } from '@/lib/api';
import { uploadAvatar } from '@/lib/profile-api';
import type { User } from '@/lib/types';

type Phase = 'crop' | 'uploading' | 'error';

export function CropModal({
  src,
  onClose,
  onUploaded,
}: {
  /** Object URL of the chosen file; null closes the modal */
  src: string | null;
  onClose: () => void;
  onUploaded: (user: User) => void;
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [phase, setPhase] = useState<Phase>('crop');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  const onCropComplete = useCallback((_: Area, pixels: Area) => setArea(pixels), []);

  const reset = () => {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setPhase('crop');
    setProgress(0);
    setError('');
  };

  const close = () => {
    if (phase === 'uploading') return;
    reset();
    onClose();
  };

  const save = async () => {
    if (!src || !area) return;
    setPhase('uploading');
    setProgress(0);
    try {
      const blob = await cropToBlob(src, area, 400);
      const { user } = await uploadAvatar(blob, setProgress);
      reset();
      onUploaded(user);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : errorMessage(err, 'Something went wrong while uploading.'),
      );
      setPhase('error');
    }
  };

  if (phase === 'error') {
    return (
      <Modal
        open={!!src}
        onClose={close}
        title="Upload failed"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button onClick={save} data-autofocus>
              Try again
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>{error || 'We could not upload your photo.'} Check your connection and try again.</p>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open={!!src}
      onClose={close}
      dismissible={phase !== 'uploading'}
      title="Crop photo"
      description="Drag to reposition. Use the slider to zoom."
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={phase === 'uploading'}>
            Cancel
          </Button>
          <Button onClick={save} loading={phase === 'uploading'} disabled={!area}>
            {phase === 'uploading' ? `Uploading ${progress}%` : 'Save photo'}
          </Button>
        </>
      }
    >
      <div className="relative h-72 overflow-hidden rounded-xl bg-slate-900 sm:h-80">
        {src && (
          <Cropper
            image={src}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            showGrid={false}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={onCropComplete}
          />
        )}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => setZoom((z) => Math.max(1, +(z - 0.2).toFixed(2)))}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
        >
          <Minus className="h-4 w-4" />
        </button>
        <input
          type="range"
          min={1}
          max={3}
          step={0.01}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          aria-label="Zoom"
          className="h-1.5 flex-1 cursor-pointer accent-slate-900"
          disabled={phase === 'uploading'}
        />
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => setZoom((z) => Math.min(3, +(z + 0.2).toFixed(2)))}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      {phase === 'uploading' && (
        <div
          className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Upload progress"
        >
          <div className="h-full bg-slate-900 transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}
    </Modal>
  );
}
