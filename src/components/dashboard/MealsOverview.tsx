import type { MealSection, MealType } from '../../types/nutrition';
import type { EnergyUnit } from '../../utils/energyUtils';
import { MealCard } from './MealCard';

interface MealsOverviewProps {
  meals: MealSection[];
  heading: string;
  energyUnit: EnergyUnit;
  recentlyAddedLogId?: string | null;
  onAddFood: (mealType: MealType) => void;
  onRemoveFood: (mealType: MealType, logId: string) => void;
}

export function MealsOverview({
  meals,
  heading,
  energyUnit,
  recentlyAddedLogId,
  onAddFood,
  onRemoveFood,
}: MealsOverviewProps) {
  const totalItems = meals.reduce((sum, meal) => sum + meal.items.length, 0);

  return (
    <section aria-label="Meals overview" className="space-y-2">
      <div className="flex items-baseline justify-between px-1">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C7267] dark:text-[#8E8E93]">
          {heading}
        </h2>
        <span className="text-[12px] font-medium text-[#5C7267] dark:text-[#8E8E93] tabular-nums">
          {totalItems === 0
            ? 'No items'
            : `${totalItems} ${totalItems === 1 ? 'item' : 'items'}`}
        </span>
      </div>

      {/* Native iOS Grouped List Container with Thin Internal Hairline Dividers */}
      <div className="glass-card rounded-2xl divide-y divide-[#143A2C]/10 dark:divide-white/[0.08] overflow-hidden">
        {meals.map((meal) => (
          <MealCard
            key={meal.type}
            meal={meal}
            energyUnit={energyUnit}
            recentlyAddedLogId={recentlyAddedLogId}
            onAddFood={onAddFood}
            onRemoveFood={onRemoveFood}
          />
        ))}
      </div>
    </section>
  );
}
