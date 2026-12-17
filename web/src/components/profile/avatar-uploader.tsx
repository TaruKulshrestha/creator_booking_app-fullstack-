'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Camera, Pencil } from 'lucide-react';
import { Avatar, FieldError } from '@/components/ui';
import { AVATAR_TYPES, MAX_AVATAR_BYTES } from '@/lib/constants';
import type { User } from '@/lib/types';
import { CropModal } from './crop-modal';

export interface AvatarUploaderHandle {
  open: () => void;
}

/** Circle avatar picker: validates type/size, opens the crop modal, uploads on save. */
export const AvatarUploader = forwardRef<
  AvatarUploaderHandle,
  { user: Pick<User, 'avatarUrl' | 'name'>; onUploaded: (user: User) => void }
>(function AvatarUploader({ user, onUploaded }, ref) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState('');

  useImperativeHandle(ref, () => ({ open: () => inputRef.current?.click() }), []);

  // Release the object URL when it's replaced or the component unmounts
  useEffect(() => {
    if (!src) return;
    return () => URL.revokeObjectURL(src);
  }, [src]);

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) {
      setError('Choose a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setError('Image is too large. Max 5 MB.');
      return;
    }
    setError('');
    setSrc(URL.createObjectURL(file));
  };

  const hasPhoto = !!user.avatarUrl;

  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="group relative block rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          aria-label={hasPhoto ? 'Change profile photo' : 'Upload profile photo'}
          aria-describedby={error ? 'avatar-error' : undefined}
        >
          {hasPhoto ? (
            <Avatar src={user.avatarUrl} name={user.name} size="2xl" />
          ) : (
            <span className="flex h-28 w-28 items-center justify-center rounded-full border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400 transition-colors group-hover:border-slate-400 group-hover:text-slate-600">
              <Camera className="h-8 w-8" aria-hidden />
            </span>
          )}
        </button>
        {hasPhoto && (
          <span
            aria-hidden
            className="pointer-events-none absolute bottom-0.5 right-0.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-slate-900 text-white"
          >
            <Pencil className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      {!hasPhoto && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-3 text-sm font-medium text-accent hover:underline"
        >
          Upload photo
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={AVATAR_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={onFile}
      />
      <FieldError id="avatar-error" className="justify-center">
        {error}
      </FieldError>
      <CropModal
        src={src}
        onClose={() => setSrc(null)}
        onUploaded={(u) => {
          setSrc(null);
          onUploaded(u);
        }}
      />
    </div>
  );
});
