import { motion } from 'framer-motion';
import { BarChart3, BookOpen, Heart, Plus, User } from 'lucide-react';
import type { ComponentType } from 'react';
import type { TabId } from '../../types/nutrition';
import { hapticLight, hapticTap } from '../../utils/haptics';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenAddFood: () => void;
}

interface NavItem {
  id: TabId;
  label: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
}

const LEFT_TABS: NavItem[] = [
  { id: 'summary', label: 'Summary', icon: Heart },
  { id: 'diary', label: 'Diary', icon: BookOpen },
];

const RIGHT_TABS: NavItem[] = [
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'profile', label: 'Profile', icon: User },
];

export function BottomNav({
  activeTab,
  onSelectTab,
  onOpenAddFood,
}: BottomNavProps) {
  const renderTab = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;

    return (
      <motion.button
        key={item.id}
        type="button"
        whileTap={{ scale: 0.93 }}
        transition={{ type: 'spring', stiffness: 450, damping: 28 }}
        onClick={() => {
          hapticLight();
          onSelectTab(item.id);
        }}
        aria-current={isActive ? 'page' : undefined}
        className={`relative flex flex-col items-center justify-center min-h-12 min-w-11 px-1 py-1 rounded-2xl transition-colors ${
          isActive
            ? 'accent-text'
            : 'text-[#8E8E93] dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white'
        }`}
      >
        {isActive && (
          <motion.span
            layoutId="activeTab"
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="pointer-events-none absolute inset-x-1 inset-y-0.5 rounded-[14px] accent-bg-soft border accent-border-soft shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
          />
        )}
        <Icon
          className="relative z-10 h-[22px] w-[22px]"
          strokeWidth={isActive ? 2.1 : 1.85}
        />
        <span className="relative z-10 text-[10px] font-medium tracking-[-0.01em] mt-1 leading-none">
          {item.label}
        </span>
      </motion.button>
    );
  };

  return (
    <nav
      aria-label="Tab bar"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 z-30 w-full max-w-md backdrop-blur-2xl bg-white/75 dark:bg-[#1C1C1E]/78 border-t border-white/80 dark:border-white/10 shadow-[0_-8px_30px_rgba(0,0,0,0.05)] dark:shadow-[0_-10px_34px_rgba(0,0,0,0.5)] px-2 pt-1.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] overflow-hidden transition-colors duration-200"
    >
      {/* Razor-thin glossy top specular sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-white/50 to-transparent dark:from-white/[0.06]"
      />
      <div className="relative z-10 grid grid-cols-5 items-center">
        {LEFT_TABS.map(renderTab)}

        <div className="flex flex-col items-center justify-center">
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 450, damping: 24 }}
            onClick={() => {
              hapticTap();
              onOpenAddFood();
            }}
            aria-label="Add food"
            className="relative flex h-12 w-12 items-center justify-center rounded-full accent-gradient-btn text-white hover:brightness-105 transition"
          >
            <Plus className="h-6 w-6" strokeWidth={2.25} />
          </motion.button>
        </div>

        {RIGHT_TABS.map(renderTab)}
      </div>
    </nav>
  );
}
