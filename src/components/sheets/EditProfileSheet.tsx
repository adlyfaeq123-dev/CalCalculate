import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  AvatarType,
  BiologicalSex,
  CalculatorProfile,
  UserProfile,
} from '../../types/nutrition';
import { hapticTap } from '../../utils/haptics';
import {
  AVATAR_COLOR_PRESETS,
  calculateBmi,
  compressAvatarImage,
  getInitialsFromName,
  PROFILE_EMOJI_OPTIONS,
} from '../../utils/profileUtils';
import { MotionSheet } from '../ui/MotionSheet';
import { UserAvatar } from '../ui/UserAvatar';

interface EditProfileSheetProps {
  isOpen: boolean;
  userProfile: UserProfile;
  calculatorProfile: CalculatorProfile;
  onSave: (
    nextProfile: UserProfile,
    nextCalculatorProfile: CalculatorProfile
  ) => void;
  onClose: () => void;
}

const AVATAR_MODES: { id: AvatarType; label: string }[] = [
  { id: 'initials', label: 'Initials' },
  { id: 'emoji', label: 'Emoji' },
  { id: 'photo', label: 'Photo' },
];

const SEX_OPTIONS: { id: BiologicalSex; label: string }[] = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
];

function sanitizeInteger(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 3);
}

function sanitizeDecimal(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const [whole = '', ...rest] = cleaned.split('.');
  if (rest.length === 0) {
    return whole.slice(0, 3);
  }
  return `${whole.slice(0, 3)}.${rest.join('').slice(0, 1)}`;
}

export function EditProfileSheet({
  isOpen,
  userProfile,
  calculatorProfile,
  onSave,
  onClose,
}: EditProfileSheetProps) {
  const [displayName, setDisplayName] = useState(userProfile.displayName);
  const [tagline, setTagline] = useState(userProfile.tagline);
  const [avatarType, setAvatarType] = useState<AvatarType>(
    userProfile.avatarType
  );
  const [avatarColor, setAvatarColor] = useState(userProfile.avatarColor);
  const [emojiValue, setEmojiValue] = useState(
    userProfile.avatarType === 'emoji'
      ? userProfile.avatarValue
      : PROFILE_EMOJI_OPTIONS[0]
  );
  const [photoDataUrl, setPhotoDataUrl] = useState(
    userProfile.avatarType === 'photo' ? userProfile.avatarValue : ''
  );
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);

  const [sex, setSex] = useState<BiologicalSex>(calculatorProfile.sex);
  const [age, setAge] = useState(calculatorProfile.age);
  const [weight, setWeight] = useState(calculatorProfile.weight);
  const [height, setHeight] = useState(calculatorProfile.height);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDisplayName(userProfile.displayName);
      setTagline(userProfile.tagline);
      setAvatarType(userProfile.avatarType);
      setAvatarColor(userProfile.avatarColor);
      setEmojiValue(
        userProfile.avatarType === 'emoji' && userProfile.avatarValue
          ? userProfile.avatarValue
          : PROFILE_EMOJI_OPTIONS[0]
      );
      setPhotoDataUrl(
        userProfile.avatarType === 'photo' ? userProfile.avatarValue : ''
      );
      setPhotoError(null);
      setIsCompressing(false);

      setSex(calculatorProfile.sex);
      setAge(calculatorProfile.age);
      setWeight(calculatorProfile.weight);
      setHeight(calculatorProfile.height);
    }
  }, [isOpen, userProfile, calculatorProfile]);

  const previewProfile = useMemo<UserProfile>(() => {
    const cleanName = displayName.trim() || 'User';
    if (avatarType === 'photo' && photoDataUrl.startsWith('data:image/')) {
      return {
        displayName: cleanName,
        avatarType: 'photo',
        avatarValue: photoDataUrl,
        avatarColor,
        tagline: tagline.trim(),
      };
    }
    if (avatarType === 'emoji') {
      return {
        displayName: cleanName,
        avatarType: 'emoji',
        avatarValue: emojiValue || PROFILE_EMOJI_OPTIONS[0],
        avatarColor,
        tagline: tagline.trim(),
      };
    }
    return {
      displayName: cleanName,
      avatarType: 'initials',
      avatarValue: getInitialsFromName(cleanName),
      avatarColor,
      tagline: tagline.trim(),
    };
  }, [displayName, tagline, avatarType, avatarColor, emojiValue, photoDataUrl]);

  const liveBmi = useMemo(
    () => calculateBmi(weight, height),
    [weight, height]
  );

  const photoSizeKb = photoDataUrl
    ? Math.max(1, Math.round((photoDataUrl.length * 0.75) / 1024))
    : 0;

  const handlePhotoSelect = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setPhotoError(null);
    setIsCompressing(true);
    try {
      const compressed = await compressAvatarImage(file);
      setPhotoDataUrl(compressed);
      setAvatarType('photo');
      hapticTap();
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Could not process image.'
      );
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSave = (event?: React.FormEvent) => {
    event?.preventDefault();
    hapticTap();

    const finalProfile: UserProfile = {
      ...previewProfile,
      // If Photo tab is selected without an uploaded photo, fall back gracefully to Initials
      avatarType:
        avatarType === 'photo' && !photoDataUrl.startsWith('data:image/')
          ? 'initials'
          : previewProfile.avatarType,
      avatarValue:
        avatarType === 'photo' && !photoDataUrl.startsWith('data:image/')
          ? getInitialsFromName(previewProfile.displayName)
          : previewProfile.avatarValue,
    };

    const finalCalcProfile: CalculatorProfile = {
      ...calculatorProfile,
      sex,
      age,
      weight,
      height,
    };

    onSave(finalProfile, finalCalcProfile);
    onClose();
  };

  return (
    <MotionSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="edit-profile-sheet-title"
      dismissLabel="Dismiss edit profile"
      maxHeightClass="max-h-[90dvh]"
    >
      {(startDrag) => (
        <>
          {/* Sticky Header */}
          <div className="shrink-0 bg-[#F2F2F7]/90 dark:bg-[#1C1C1E]/90 border-b border-black/[0.05] dark:border-white/10">
            <div
              onPointerDown={startDrag}
              className="flex justify-center pt-2.5 pb-1 cursor-grab active:cursor-grabbing touch-none"
            >
              <div className="h-[5px] w-9 rounded-full bg-black/20 dark:bg-white/25" />
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-1.5 pb-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 min-w-14 flex items-center justify-start text-[16px] font-normal text-[#8E8E93] dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white active:opacity-60 transition"
              >
                Cancel
              </button>

              <h2
                id="edit-profile-sheet-title"
                className="flex-1 min-w-0 text-center text-[16px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white truncate"
              >
                Edit Profile
              </h2>

              <button
                type="button"
                onClick={() => handleSave()}
                className="min-h-11 min-w-14 flex items-center justify-end text-[16px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:opacity-60 transition"
              >
                Save
              </button>
            </div>
          </div>

          {/* Scrollable Form */}
          <form
            onSubmit={handleSave}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-safe space-y-5"
          >
            {/* Avatar Preview + Customizer */}
            <section aria-label="Avatar customization" className="space-y-3">
              <div className="flex flex-col items-center gap-2">
                <UserAvatar profile={previewProfile} size="xl" />
                <p className="text-[13px] font-semibold text-[#1C1C1E] dark:text-white">
                  {previewProfile.displayName}
                </p>
              </div>

              {/* 3-Way Avatar Type Segmented Control */}
              <div
                role="radiogroup"
                aria-label="Avatar style"
                className="grid grid-cols-3 gap-0.5 rounded-[10px] bg-[#767680]/12 dark:bg-[#767680]/24 p-0.5"
              >
                {AVATAR_MODES.map((mode) => {
                  const isSelected = avatarType === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => {
                        hapticTap();
                        setAvatarType(mode.id);
                      }}
                      className={`min-h-9 rounded-[8px] px-2 text-[13px] font-semibold tracking-[-0.01em] transition active:scale-[0.98] ${
                        isSelected
                          ? 'bg-white dark:bg-[#636366] text-[#1C1C1E] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                          : 'text-[#1C1C1E]/70 dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>

              {/* Style-Specific Controls */}
              <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 p-3.5 space-y-3">
                {avatarType === 'photo' ? (
                  <div className="space-y-2.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(event) => {
                        void handlePhotoSelect(event);
                      }}
                      className="sr-only"
                      aria-label="Upload profile photo"
                    />

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isCompressing}
                        onClick={() => fileInputRef.current?.click()}
                        className="flex-1 min-h-10 rounded-[11px] bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF] text-[13px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] disabled:opacity-50 transition"
                      >
                        <Camera className="h-4 w-4" strokeWidth={2} />
                        <span>
                          {isCompressing
                            ? 'Compressing...'
                            : photoDataUrl
                              ? 'Change Photo'
                              : 'Choose Photo'}
                        </span>
                      </button>

                      {photoDataUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            hapticTap();
                            setPhotoDataUrl('');
                            setAvatarType('initials');
                          }}
                          aria-label="Remove uploaded photo"
                          className="min-h-10 px-3 rounded-[11px] bg-[#FF3B30]/12 dark:bg-[#FF453A]/20 text-[#FF3B30] dark:text-[#FF453A] text-[13px] font-semibold flex items-center justify-center gap-1 active:scale-[0.97] transition"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={2} />
                        </button>
                      )}
                    </div>

                    <p className="text-[11px] text-[#8E8E93] dark:text-[#98989D] text-center">
                      {photoDataUrl
                        ? `Compressed to 160×160 JPEG (~${photoSizeKb} KB) for fast local & Sheet storage.`
                        : 'Automatically resized to 160×160 JPEG (<15 KB) on your device.'}
                    </p>

                    {photoError && (
                      <p
                        role="alert"
                        className="text-[12px] font-medium text-[#FF3B30] dark:text-[#FF453A] text-center"
                      >
                        {photoError}
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    {avatarType === 'emoji' && (
                      <div className="grid grid-cols-8 gap-1.5">
                        {PROFILE_EMOJI_OPTIONS.map((emoji) => {
                          const isSelected = emojiValue === emoji;
                          return (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => {
                                hapticTap();
                                setEmojiValue(emoji);
                              }}
                              aria-label={`Choose ${emoji} avatar`}
                              aria-pressed={isSelected}
                              className={`flex h-9 w-full items-center justify-center rounded-[10px] text-[19px] active:scale-90 transition ${
                                isSelected
                                  ? 'bg-[#007AFF]/18 dark:bg-[#0A84FF]/28 ring-2 ring-[#007AFF] dark:ring-[#0A84FF]'
                                  : 'bg-[#F2F2F7] dark:bg-[#1C1C1E] hover:bg-black/[0.06] dark:hover:bg-white/10'
                              }`}
                            >
                              {emoji}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Apple Gradient Color Swatches */}
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                        Color
                      </span>
                      <div className="flex items-center gap-2">
                        {AVATAR_COLOR_PRESETS.map((preset) => {
                          const isSelected = avatarColor === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => {
                                hapticTap();
                                setAvatarColor(preset.id);
                              }}
                              aria-label={`${preset.label} gradient`}
                              aria-pressed={isSelected}
                              className={`flex h-8 w-8 items-center justify-center rounded-full ${preset.swatchClass} shadow-sm active:scale-90 transition ${
                                isSelected
                                  ? 'ring-2 ring-offset-2 ring-[#007AFF] dark:ring-[#0A84FF] dark:ring-offset-[#2C2C2E]'
                                  : 'opacity-85 hover:opacity-100'
                              }`}
                            >
                              {isSelected && (
                                <Check
                                  className="h-4 w-4 text-white"
                                  strokeWidth={2.8}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* Personal Details — iOS Inset Grouped Card */}
            <section aria-label="Personal details" className="space-y-1.5">
              <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                Identity
              </h3>
              <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
                <label className="flex items-center justify-between gap-3 px-4 py-2 min-h-[52px] cursor-text">
                  <span className="text-[15px] text-[#1C1C1E] dark:text-white shrink-0">
                    Name
                  </span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(event) =>
                      setDisplayName(event.target.value.slice(0, 40))
                    }
                    placeholder="e.g., Adly"
                    aria-label="Display name"
                    className="flex-1 min-w-0 min-h-9 rounded-[8px] px-2 text-right text-[15px] font-semibold text-[#1C1C1E] dark:text-white placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:bg-[#F2F2F7] dark:focus:bg-[#3A3A3C] transition"
                  />
                </label>

                <div className="px-4">
                  <label className="flex items-center justify-between gap-3 py-2 min-h-[52px] border-t border-gray-100 dark:border-[#38383A] cursor-text">
                    <span className="text-[15px] text-[#1C1C1E] dark:text-white shrink-0">
                      Goal Note
                    </span>
                    <input
                      type="text"
                      value={tagline}
                      onChange={(event) =>
                        setTagline(event.target.value.slice(0, 60))
                      }
                      placeholder="Optional (e.g., Stay consistent)"
                      aria-label="Personal goal note or tagline"
                      className="flex-1 min-w-0 min-h-9 rounded-[8px] px-2 text-right text-[14px] text-[#1C1C1E] dark:text-white placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:bg-[#F2F2F7] dark:focus:bg-[#3A3A3C] transition"
                    />
                  </label>
                </div>
              </div>
            </section>

            {/* Body Metrics — Synced directly with BMR/TDEE calculatorProfile */}
            <section aria-label="Body metrics" className="space-y-1.5">
              <div className="flex items-center justify-between px-2">
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                  Body Metrics
                </h3>
                {liveBmi && (
                  <span className="text-[11px] font-semibold tabular-nums">
                    <span className="text-[#8E8E93] dark:text-[#98989D]">
                      BMI {liveBmi.formatted} ·{' '}
                    </span>
                    <span className={liveBmi.toneClass}>{liveBmi.label}</span>
                  </span>
                )}
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
                {/* Sex */}
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 min-h-[52px]">
                  <span className="text-[15px] text-[#1C1C1E] dark:text-white">
                    Sex
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Biological sex"
                    className="grid grid-cols-2 gap-0.5 rounded-[9px] bg-[#767680]/12 dark:bg-[#767680]/24 p-0.5 w-[156px]"
                  >
                    {SEX_OPTIONS.map((option) => {
                      const isSelected = sex === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => {
                            hapticTap();
                            setSex(option.id);
                          }}
                          className={`min-h-8 rounded-[7px] text-[13px] font-semibold transition active:scale-[0.98] ${
                            isSelected
                              ? 'bg-white dark:bg-[#636366] text-[#1C1C1E] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                              : 'text-[#1C1C1E]/70 dark:text-[#98989D]'
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Age */}
                <div className="px-4">
                  <label className="flex items-center justify-between gap-3 py-2 min-h-[52px] border-t border-gray-100 dark:border-[#38383A] cursor-text">
                    <span className="text-[15px] text-[#1C1C1E] dark:text-white">
                      Age
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={age}
                        onChange={(event) =>
                          setAge(sanitizeInteger(event.target.value))
                        }
                        placeholder="28"
                        aria-label="Age in years"
                        className="w-20 min-h-9 rounded-[8px] px-2 text-right text-[15px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:bg-[#F2F2F7] dark:focus:bg-[#3A3A3C] transition"
                      />
                      <span className="w-7 text-[14px] text-[#8E8E93] dark:text-[#98989D]">
                        yrs
                      </span>
                    </div>
                  </label>
                </div>

                {/* Weight */}
                <div className="px-4">
                  <label className="flex items-center justify-between gap-3 py-2 min-h-[52px] border-t border-gray-100 dark:border-[#38383A] cursor-text">
                    <span className="text-[15px] text-[#1C1C1E] dark:text-white">
                      Weight
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={weight}
                        onChange={(event) =>
                          setWeight(sanitizeDecimal(event.target.value))
                        }
                        placeholder="70"
                        aria-label="Weight in kilograms"
                        className="w-20 min-h-9 rounded-[8px] px-2 text-right text-[15px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:bg-[#F2F2F7] dark:focus:bg-[#3A3A3C] transition"
                      />
                      <span className="w-7 text-[14px] text-[#8E8E93] dark:text-[#98989D]">
                        kg
                      </span>
                    </div>
                  </label>
                </div>

                {/* Height */}
                <div className="px-4">
                  <label className="flex items-center justify-between gap-3 py-2 min-h-[52px] border-t border-gray-100 dark:border-[#38383A] cursor-text">
                    <span className="text-[15px] text-[#1C1C1E] dark:text-white">
                      Height
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={height}
                        onChange={(event) =>
                          setHeight(sanitizeDecimal(event.target.value))
                        }
                        placeholder="172"
                        aria-label="Height in centimeters"
                        className="w-20 min-h-9 rounded-[8px] px-2 text-right text-[15px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:bg-[#F2F2F7] dark:focus:bg-[#3A3A3C] transition"
                      />
                      <span className="w-7 text-[14px] text-[#8E8E93] dark:text-[#98989D]">
                        cm
                      </span>
                    </div>
                  </label>
                </div>
              </div>
            </section>

            {/* Privacy Footer Note */}
            <div className="flex items-start gap-2 px-2 pb-4 text-[12px] text-[#8E8E93] dark:text-[#98989D] leading-relaxed">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[#8E8E93] dark:text-[#98989D] mt-0.5"
                strokeWidth={2}
              />
              <p>
                Stored locally on this device. Only synced to your personal
                Google Sheet when Cloud Sync is enabled.
              </p>
            </div>
          </form>
        </>
      )}
    </MotionSheet>
  );
}
