import React, { useRef } from 'react';
import { Camera, Trash2, X } from 'lucide-react';
import type { Member } from '../types';

export const RIDER_EMOJIS = [
  '🏍️',
  '🚗',
  '🚙',
  '😎',
  '🤠',
  '🪖',
  '🧑‍✈️',
  '🦊',
  '🦅',
  '⚡',
  '🔥',
  '🌄',
  '🛡️',
  '🧭',
  '🏕️',
  '✌️',
];

/**
 * Resizes an uploaded photo client-side to a crisp small avatar (max 160px)
 * so it stays fast and fits comfortably inside localStorage offline cache.
 */
export function resizeImageToAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        // Center-crop square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export const MemberAvatar: React.FC<{
  member?: Pick<Member, 'name' | 'avatarInitials' | 'avatarColor' | 'avatarPhoto' | 'avatarEmoji'>;
  sizeClass?: string;
  textClass?: string;
  onClick?: () => void;
  title?: string;
}> = ({ member, sizeClass = 'w-10 h-10', textClass = 'text-xs', onClick, title }) => {
  const content = member?.avatarPhoto ? (
    <img
      src={member.avatarPhoto}
      alt={member.name}
      className="w-full h-full object-cover rounded-full"
    />
  ) : member?.avatarEmoji ? (
    <span className="leading-none text-[18px]">{member.avatarEmoji}</span>
  ) : (
    <span className={`${textClass} font-extrabold text-white`}>{member?.avatarInitials ?? 'RP'}</span>
  );

  const bgStyle = member?.avatarPhoto
    ? undefined
    : { backgroundColor: member?.avatarEmoji ? 'rgba(249,115,22,0.16)' : member?.avatarColor ?? '#f97316' };

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title ?? 'Tap to add photo or emoji'}
        style={bgStyle}
        className={`${sizeClass} rounded-full flex items-center justify-center shrink-0 overflow-hidden cursor-pointer ring-2 ring-transparent hover:ring-orange-400 transition relative group`}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      style={bgStyle}
      className={`${sizeClass} rounded-full flex items-center justify-center shrink-0 overflow-hidden`}
    >
      {content}
    </div>
  );
};

interface AvatarPickerModalProps {
  open: boolean;
  personName: string;
  currentPhoto?: string;
  currentEmoji?: string;
  currentColor?: string;
  currentInitials?: string;
  onClose: () => void;
  onSave: (update: { avatarPhoto?: string; avatarEmoji?: string }) => void;
}

export const AvatarPickerModal: React.FC<AvatarPickerModalProps> = ({
  open,
  personName,
  currentPhoto,
  currentEmoji,
  currentColor,
  currentInitials,
  onClose,
  onSave,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToAvatar(file);
      onSave({ avatarPhoto: dataUrl, avatarEmoji: undefined });
      onClose();
    } catch {
      // ignore invalid file
    }
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-[950] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="animate-fade-up rp-card w-full max-w-[400px] rounded-t-[28px] sm:rounded-[28px] p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
              Rider Avatar
            </div>
            <h2 className="text-lg font-extrabold leading-tight truncate">{personName}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full rp-subtle flex items-center justify-center cursor-pointer"
            aria-label="Close avatar picker"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Preview + Upload Photo */}
        <div className="flex items-center gap-3.5 rp-subtle rounded-2xl p-3">
          <MemberAvatar
            member={{
              name: personName,
              avatarInitials: currentInitials ?? personName.slice(0, 2).toUpperCase(),
              avatarColor: currentColor ?? '#f97316',
              avatarPhoto: currentPhoto,
              avatarEmoji: currentEmoji,
            }}
            sizeClass="w-16 h-16"
            textClass="text-lg"
          />
          <div className="flex-1 space-y-1.5">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="min-h-[42px] w-full px-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <Camera className="w-4 h-4" /> Upload Photo (Optional)
            </button>
            {(currentPhoto || currentEmoji) && (
              <button
                type="button"
                onClick={() => {
                  onSave({ avatarPhoto: undefined, avatarEmoji: undefined });
                  onClose();
                }}
                className="min-h-[34px] w-full px-3 rounded-xl text-[11px] font-bold rp-muted hover:text-red-500 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Reset to Initials
              </button>
            )}
          </div>
        </div>

        {/* Emoji Suggestions */}
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-2">
            Or Pick a Rider Emoji
          </div>
          <div className="grid grid-cols-4 gap-2">
            {RIDER_EMOJIS.map((em) => {
              const selected = currentEmoji === em && !currentPhoto;
              return (
                <button
                  type="button"
                  key={em}
                  onClick={() => {
                    onSave({ avatarEmoji: em, avatarPhoto: undefined });
                    onClose();
                  }}
                  className={`min-h-[48px] rounded-2xl text-2xl flex items-center justify-center border transition cursor-pointer active:scale-95 ${
                    selected
                      ? 'border-orange-500 bg-orange-500/15'
                      : 'rp-border rp-subtle hover:border-orange-400'
                  }`}
                >
                  {em}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
