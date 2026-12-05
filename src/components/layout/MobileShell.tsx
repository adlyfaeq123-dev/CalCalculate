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
    <div className="min-h-dvh w-full bg-[#E5E5EA] dark:bg-[#050507] flex justify-center transition-colors duration-200">
      <div className="relative flex flex-col w-full max-w-md min-h-dvh bg-[#F2F2F7] dark:bg-[#000000] overflow-x-clip sm:border-x sm:border-black/[0.08] sm:dark:border-white/10 transition-colors duration-200">
        {/* Lush Multi-Color Ambient Radial Mesh Background for Glass Refraction */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-md overflow-hidden z-0"
        >
          {/* Top-left: Light Mint/Emerald · Dark Electric Blue */}
          <div className="absolute -top-24 -left-16 h-80 w-80 rounded-full bg-[#34C759]/[0.16] dark:bg-[#0A84FF]/[0.20] blur-3xl transition-colors duration-500" />
          {/* Mid-right: Light Sky Cyan · Dark Emerald Aurora */}
          <div className="absolute top-36 -right-20 h-80 w-80 rounded-full bg-[#32ADE6]/[0.16] dark:bg-[#30D158]/[0.18] blur-3xl transition-colors duration-500" />
          {/* Lower-left: Light Warm Peach/Coral · Dark Royal Purple */}
          <div className="absolute bottom-24 -left-16 h-72 w-72 rounded-full bg-[#FF9500]/[0.13] dark:bg-[#BF5AF2]/[0.17] blur-3xl transition-colors duration-500" />
          {/* Dynamic App Accent Glow Orb */}
          <div
            className="absolute top-[52%] left-1/2 -translate-x-1/2 h-64 w-64 rounded-full blur-3xl opacity-[0.14] dark:opacity-[0.18] transition-all duration-500"
            style={{ backgroundColor: 'var(--app-accent)' }}
          />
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
