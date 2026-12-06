import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  CalendarHeart,
  Heart,
  Plus,
  User,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { TabId } from '../../types/nutrition';
import { hapticLight, hapticTap } from '../../utils/haptics';
import { playTap } from '../../utils/soundEffects';

interface BottomNavProps {
  activeTab: TabId;
  cycleEnabled: boolean;
  onSelectTab: (tab: TabId) => void;
  onOpenAddFood: () => void;
  onOpenLogCycle: () => void;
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

const CYCLE_TAB: NavItem = {
  id: 'cycle',
  label: 'Cycle',
  icon: CalendarHeart,
};

const RIGHT_TABS: NavItem[] = [
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'profile', label: 'Profile', icon: User },
];

export function BottomNav({
  activeTab,
  cycleEnabled,
  onSelectTab,
  onOpenAddFood,
  onOpenLogCycle,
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
          playTap();
          onSelectTab(item.id);
        }}
        aria-current={isActive ? 'page' : undefined}
        className={`relative flex flex-col items-center justify-center min-h-11 min-w-11 px-1 py-1 rounded-2xl transition-colors ${
          isActive
            ? 'accent-text'
            : 'text-[#4A6358] dark:text-[#98989D] hover:text-[#143A2C] dark:hover:text-white'
        }`}
      >
        {isActive && (
          <motion.span
            layoutId="activeTab"
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="pointer-events-none absolute inset-x-1.5 inset-y-0.5 rounded-[13px] accent-pill-airy"
          />
        )}
        <Icon
          className="relative z-10 h-[21px] w-[21px]"
          strokeWidth={isActive ? 2.1 : 1.8}
        />
        <span className="relative z-10 text-[10px] font-medium tracking-[-0.01em] mt-0.5 leading-none">
          {item.label}
        </span>
      </motion.button>
    );
  };

  const handleFabClick = () => {
    hapticTap();
    playTap();
    if (activeTab === 'cycle') {
      onOpenLogCycle();
    } else {
      onOpenAddFood();
    }
  };

  return (
    <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-30 flex justify-center">
      <div className="relative w-full max-w-md">
        {/* Floating "+" CTA above bottom-right when 5-tab Cycle bar is active */}
        <AnimatePresence>
          {cycleEnabled && (
            <motion.button
              key="floating-quick-add-fab"
              type="button"
              initial={{ opacity: 0, scale: 0.8, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: 12 }}
              whileTap={{ scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 440, damping: 26 }}
              onClick={handleFabClick}
              aria-label={activeTab === 'cycle' ? 'Log period or cycle day' : 'Add food'}
              title={activeTab === 'cycle' ? 'Log period or cycle day' : 'Add food'}
              className="pointer-events-auto absolute -top-[62px] right-4 z-20 flex h-12 w-12 items-center justify-center rounded-full cta-orange-fab text-white hover:brightness-105 transition"
            >
              <Plus className="h-[23px] w-[23px]" strokeWidth={2.35} />
            </motion.button>
          )}
        </AnimatePresence>

        {/* Soft vertical gradient fade so scrolling cards dissolve smoothly behind the bar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-9 inset-x-0 bottom-0 bg-gradient-to-t from-[#F5EFE6]/94 via-[#F5EFE6]/60 to-transparent dark:from-[#090A0F]/92 dark:via-[#090A0F]/55 to-transparent"
        />

        <nav
          aria-label="Tab bar"
          className="pointer-events-auto relative w-full bg-[#F5EFE6]/75 dark:bg-[#090A0F]/70 backdrop-blur-2xl border-t border-[#143A2C]/[0.08] dark:border-white/[0.06] px-2 pt-2 pb-[max(env(safe-area-inset-bottom),10px)] transition-colors duration-200"
        >
          <div className="relative z-10 grid grid-cols-5 items-center">
            {LEFT_TABS.map(renderTab)}

            {cycleEnabled ? (
              renderTab(CYCLE_TAB)
            ) : (
              <div className="flex flex-col items-center justify-center">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                  onClick={() => {
                    hapticTap();
                    playTap();
                    onOpenAddFood();
                  }}
                  aria-label="Add food"
                  className="relative flex h-11 w-11 items-center justify-center rounded-full cta-orange-fab text-white hover:brightness-105 transition"
                >
                  <Plus className="h-[22px] w-[22px]" strokeWidth={2.25} />
                </motion.button>
              </div>
            )}

            {RIGHT_TABS.map(renderTab)}
          </div>
        </nav>
      </div>
    </div>
  );
}
