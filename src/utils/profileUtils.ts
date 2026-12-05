import type { AvatarColor, AvatarType, UserProfile } from '../types/nutrition';

export const VALID_AVATAR_TYPES: AvatarType[] = ['initials', 'emoji', 'photo'];

export const VALID_AVATAR_COLORS: AvatarColor[] = [
  'blue',
  'green',
  'orange',
  'purple',
  'pink',
  'teal',
];

export const DEFAULT_USER_PROFILE: UserProfile = {
  displayName: 'User',
  avatarType: 'initials',
  avatarValue: 'U',
  avatarColor: 'blue',
  tagline: '',
};

export const AVATAR_COLOR_PRESETS: {
  id: AvatarColor;
  label: string;
  gradientClass: string;
  swatchClass: string;
}[] = [
  {
    id: 'blue',
    label: 'Blue',
    gradientClass: 'from-[#38A1FF] to-[#007AFF]',
    swatchClass: 'bg-gradient-to-br from-[#38A1FF] to-[#007AFF]',
  },
  {
    id: 'green',
    label: 'Green',
    gradientClass: 'from-[#4CD964] to-[#24B44B]',
    swatchClass: 'bg-gradient-to-br from-[#4CD964] to-[#24B44B]',
  },
  {
    id: 'orange',
    label: 'Orange',
    gradientClass: 'from-[#FFB340] to-[#FF9500]',
    swatchClass: 'bg-gradient-to-br from-[#FFB340] to-[#FF9500]',
  },
  {
    id: 'purple',
    label: 'Purple',
    gradientClass: 'from-[#C874FF] to-[#AF52DE]',
    swatchClass: 'bg-gradient-to-br from-[#C874FF] to-[#AF52DE]',
  },
  {
    id: 'pink',
    label: 'Pink',
    gradientClass: 'from-[#FF6B8B] to-[#FF2D55]',
    swatchClass: 'bg-gradient-to-br from-[#FF6B8B] to-[#FF2D55]',
  },
  {
    id: 'teal',
    label: 'Teal',
    gradientClass: 'from-[#5AC8FA] to-[#30B0C7]',
    swatchClass: 'bg-gradient-to-br from-[#5AC8FA] to-[#30B0C7]',
  },
];

export const PROFILE_EMOJI_OPTIONS: string[] = [
  '🏃',
  '💪',
  '🥗',
  '🥑',
  '🔥',
  '⚡️',
  '🧘',
  '🚴',
  '🏋️',
  '🍏',
  '💧',
  '🌟',
  '😎',
  '😊',
  '🦁',
  '🌿',
];

export function getAvatarGradientClass(color: AvatarColor): string {
  return (
    AVATAR_COLOR_PRESETS.find((preset) => preset.id === color)?.gradientClass ??
    AVATAR_COLOR_PRESETS[0].gradientClass
  );
}

export function getInitialsFromName(name: string): string {
  const cleaned = name.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'U';
  const parts = cleaned.split(' ').filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function isPersonalizedName(displayName: string): boolean {
  const trimmed = displayName.trim();
  return trimmed.length > 0 && trimmed.toLowerCase() !== 'user';
}

export function getTimeOfDayGreeting(
  displayName: string,
  now: Date = new Date()
): string | null {
  if (!isPersonalizedName(displayName)) return null;
  const firstName = displayName.trim().split(/\s+/)[0];
  const hour = now.getHours();
  if (hour < 12) return `Good morning, ${firstName}`;
  if (hour < 18) return `Good afternoon, ${firstName}`;
  return `Good evening, ${firstName}`;
}

export interface BmiReadout {
  value: number;
  formatted: string;
  label: 'Underweight' | 'Normal' | 'Overweight' | 'Obese';
  toneClass: string;
}

export function calculateBmi(
  weightStr: string,
  heightStr: string
): BmiReadout | null {
  const weight = Number.parseFloat(weightStr);
  const heightCm = Number.parseFloat(heightStr);

  if (
    !Number.isFinite(weight) ||
    !Number.isFinite(heightCm) ||
    weight < 20 ||
    weight > 350 ||
    heightCm < 80 ||
    heightCm > 260
  ) {
    return null;
  }

  const heightM = heightCm / 100;
  const raw = weight / (heightM * heightM);
  const value = Math.round(raw * 10) / 10;

  if (value < 18.5) {
    return {
      value,
      formatted: value.toFixed(1),
      label: 'Underweight',
      toneClass: 'text-[#007AFF] dark:text-[#0A84FF]',
    };
  }
  if (value < 25) {
    return {
      value,
      formatted: value.toFixed(1),
      label: 'Normal',
      toneClass: 'text-[#248A3D] dark:text-[#30D158]',
    };
  }
  if (value < 30) {
    return {
      value,
      formatted: value.toFixed(1),
      label: 'Overweight',
      toneClass: 'text-[#B25000] dark:text-[#FF9F0A]',
    };
  }
  return {
    value,
    formatted: value.toFixed(1),
    label: 'Obese',
    toneClass: 'text-[#FF3B30] dark:text-[#FF453A]',
  };
}

/**
 * Center-crops and compresses an uploaded image file on an offscreen 160x160 canvas
 * into a lightweight JPEG data URL (typically < 15 KB) suitable for localStorage and Google Sheets.
 */
export function compressAvatarImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Invalid image file.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const targetSize = 160;
        const canvas = document.createElement('canvas');
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable.'));
          return;
        }

        // Center-crop to 1:1 square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#1C1C1E';
        ctx.fillRect(0, 0, targetSize, targetSize);
        ctx.drawImage(
          img,
          sx,
          sy,
          minSide,
          minSide,
          0,
          0,
          targetSize,
          targetSize
        );

        // Iteratively step quality down to keep data URL safely under ~15 KB (~20k chars)
        const qualities = [0.8, 0.68, 0.56, 0.45];
        let result = canvas.toDataURL('image/jpeg', 0.8);
        for (const q of qualities) {
          result = canvas.toDataURL('image/jpeg', q);
          if (result.length <= 20000) break;
        }

        resolve(result);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function normalizeUserProfile(raw: unknown): UserProfile {
  if (typeof raw !== 'object' || raw === null) {
    return DEFAULT_USER_PROFILE;
  }

  const source = raw as Partial<UserProfile>;
  const displayName =
    typeof source.displayName === 'string' && source.displayName.trim()
      ? source.displayName.trim().slice(0, 40)
      : DEFAULT_USER_PROFILE.displayName;

  const avatarType: AvatarType = VALID_AVATAR_TYPES.includes(
    source.avatarType as AvatarType
  )
    ? (source.avatarType as AvatarType)
    : 'initials';

  const avatarColor: AvatarColor = VALID_AVATAR_COLORS.includes(
    source.avatarColor as AvatarColor
  )
    ? (source.avatarColor as AvatarColor)
    : 'blue';

  let avatarValue =
    typeof source.avatarValue === 'string' ? source.avatarValue.trim() : '';

  if (avatarType === 'initials') {
    avatarValue = getInitialsFromName(displayName);
  } else if (avatarType === 'emoji') {
    avatarValue = avatarValue || PROFILE_EMOJI_OPTIONS[0];
  } else if (avatarType === 'photo') {
    if (!avatarValue.startsWith('data:image/')) {
      return {
        displayName,
        avatarType: 'initials',
        avatarValue: getInitialsFromName(displayName),
        avatarColor,
        tagline:
          typeof source.tagline === 'string'
            ? source.tagline.trim().slice(0, 60)
            : '',
      };
    }
  }

  const tagline =
    typeof source.tagline === 'string' ? source.tagline.trim().slice(0, 60) : '';

  return {
    displayName,
    avatarType,
    avatarValue,
    avatarColor,
    tagline,
  };
}
