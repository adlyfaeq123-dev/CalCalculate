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
    <div className="min-h-dvh w-full bg-[#EAE3D8] dark:bg-[#000000] flex justify-center transition-colors duration-200">
      <div className="relative flex flex-col w-full max-w-md min-h-dvh bg-[#F5EFE6] dark:bg-[#000000] overflow-x-clip sm:border-x sm:border-[#143A2C]/10 sm:dark:border-white/[0.08] transition-colors duration-200">
        <div className="relative z-10 flex flex-col flex-1 min-h-dvh">
          {header}
          <main className="flex-1 px-4 pt-2 pb-32 space-y-5">{children}</main>
          {bottomNav}
        </div>
        {overlay}
      </div>
    </div>
  );
}
