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
    ring: 'border border-[#143A2C]/12 dark:border-white/12',
  },
  lg: {
    container: 'h-16 w-16',
    initialsText: 'text-[22px]',
    emojiText: 'text-[32px]',
    ring: 'border border-[#143A2C]/15 dark:border-white/15',
  },
  xl: {
    container: 'h-20 w-20',
    initialsText: 'text-[28px]',
    emojiText: 'text-[38px]',
    ring: 'border border-[#143A2C]/15 dark:border-white/15',
  },
};

export function UserAvatar({
  profile,
  size = 'sm',
  className = '',
}: UserAvatarProps) {
  const styles = SIZE_CLASSES[size];
  const bgClass = getAvatarGradientClass(profile.avatarColor);
  const hasValidPhoto =
    profile.avatarType === 'photo' &&
    profile.avatarValue.startsWith('data:image/');

  if (hasValidPhoto) {
    return (
      <span
        className={`relative inline-flex shrink-0 items-center justify-center rounded-full overflow-hidden bg-[#181A20] ${styles.container} ${styles.ring} ${className}`}
      >
        <img
          src={profile.avatarValue}
          alt={profile.displayName || 'User avatar'}
          className="h-full w-full object-cover"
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
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full overflow-hidden ${bgClass} ${styles.container} ${styles.ring} ${className}`}
    >
      <span
        className={`relative z-10 select-none leading-none ${
          isEmoji
            ? styles.emojiText
            : `font-display font-semibold tracking-tight text-white ${styles.initialsText}`
        }`}
      >
        {displayGlyph}
      </span>
    </span>
  );
}
