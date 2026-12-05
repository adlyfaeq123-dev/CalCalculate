import type { UserProfile } from '../../types/nutrition';
import {
  getAvatarGradientClass,
  getInitialsFromName,
} from '../../utils/profileUtils';

type AvatarSize = 'sm' | 'lg' | 'xl';

interface UserAvatarProps {
  profile: UserProfile;
  size?: AvatarSize;
  className?: string;
}

const SIZE_CLASSES: Record<
  AvatarSize,
  {
    container: string;
    initialsText: string;
    emojiText: string;
    ring: string;
  }
> = {
  sm: {
    container: 'h-9 w-9',
    initialsText: 'text-[13px]',
    emojiText: 'text-[18px]',
    ring: 'ring-1 ring-white/80 dark:ring-white/15 shadow-[0_2px_8px_rgba(0,0,0,0.08)]',
  },
  lg: {
    container: 'h-16 w-16',
    initialsText: 'text-[22px]',
    emojiText: 'text-[32px]',
    ring: 'ring-2 ring-white/90 dark:ring-white/20 shadow-[0_6px_20px_rgba(0,0,0,0.14)]',
  },
  xl: {
    container: 'h-20 w-20',
    initialsText: 'text-[28px]',
    emojiText: 'text-[38px]',
    ring: 'ring-[2.5px] ring-white/90 dark:ring-white/20 shadow-[0_8px_24px_rgba(0,0,0,0.16)]',
  },
};

export function UserAvatar({
  profile,
  size = 'sm',
  className = '',
}: UserAvatarProps) {
  const styles = SIZE_CLASSES[size];
  const gradient = getAvatarGradientClass(profile.avatarColor);
  const hasValidPhoto =
    profile.avatarType === 'photo' &&
    profile.avatarValue.startsWith('data:image/');

  if (hasValidPhoto) {
    return (
      <span
        className={`relative inline-flex shrink-0 items-center justify-center rounded-full overflow-hidden bg-[#2C2C2E] ${styles.container} ${styles.ring} ${className}`}
      >
        <img
          src={profile.avatarValue}
          alt={profile.displayName || 'User avatar'}
          className="h-full w-full object-cover"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_1px_1px_rgba(255,255,255,0.45)]"
        />
      </span>
    );
  }

  const isEmoji = profile.avatarType === 'emoji';
  const displayGlyph = isEmoji
    ? profile.avatarValue || '🏃'
    : getInitialsFromName(profile.displayName);

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full overflow-hidden bg-gradient-to-br ${gradient} ${styles.container} ${styles.ring} ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/30 to-transparent"
      />
      <span
        className={`relative z-10 select-none leading-none ${
          isEmoji
            ? styles.emojiText
            : `font-display font-bold tracking-[-0.02em] text-white ${styles.initialsText}`
        }`}
      >
        {displayGlyph}
      </span>
    </span>
  );
}
