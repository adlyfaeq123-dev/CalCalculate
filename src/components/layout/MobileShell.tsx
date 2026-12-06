import type { ReactNode } from 'react';

interface MobileShellProps {
  header: ReactNode;
  bottomNav: ReactNode;
  overlay?: ReactNode;
  children: ReactNode;
}

export function MobileShell({
  header,
  bottomNav,
  overlay,
  children,
}: MobileShellProps) {
  return (
    <div className="min-h-dvh w-full bg-[#E2E8F0] dark:bg-[#050609] flex justify-center transition-colors duration-200">
      <div className="relative flex flex-col w-full max-w-md min-h-dvh bg-[#F4F6FA] dark:bg-[#090A0F] overflow-x-clip sm:border-x sm:border-black/[0.08] sm:dark:border-white/[0.08] transition-colors duration-200">
        {/* 30% Secondary Electric Royal Blue Ambient Glow for Frosted Glass Depth */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-md overflow-hidden z-0"
        >
          {/* Top Hero / Widget Radial Electric Blue Glow (#2563EB/20) */}
          <div className="absolute -top-20 left-1/2 -translate-x-1/2 h-80 w-[22rem] rounded-full bg-[#2563EB]/[0.14] dark:bg-[#2563EB]/[0.20] blur-3xl transition-colors duration-500" />
          {/* Mid-right Subtle Cool Electric Blue Refraction Wash */}
          <div className="absolute top-44 -right-20 h-72 w-72 rounded-full bg-[#3B82F6]/[0.11] dark:bg-[#1D4ED8]/[0.16] blur-3xl transition-colors duration-500" />
          {/* Lower-left Deep Midnight Blue Mist */}
          <div className="absolute bottom-28 -left-20 h-72 w-72 rounded-full bg-[#3B82F6]/[0.09] dark:bg-[#2563EB]/[0.13] blur-3xl transition-colors duration-500" />
          {/* Whisper-Soft 10% Warm Orange Rim Accent behind center FAB */}
          <div className="absolute -bottom-16 left-1/2 -translate-x-1/2 h-44 w-56 rounded-full bg-[#F97316]/[0.06] dark:bg-[#F97316]/[0.08] blur-3xl transition-colors duration-500" />
        </div>

        <div className="relative z-10 flex flex-col flex-1 min-h-dvh">
          {header}
          <main className="flex-1 px-4 pt-2 pb-28 space-y-5">{children}</main>
          {bottomNav}
        </div>
        {overlay}
      </div>
    </div>
  );
}
