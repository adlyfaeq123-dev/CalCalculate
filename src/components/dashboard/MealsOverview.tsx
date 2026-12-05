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
    <section aria-label="Meals overview" className="space-y-3">
      <div className="flex items-baseline justify-between px-1">
        <h2 className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#1C1C1E] dark:text-white">
          {heading}
        </h2>
        <span className="text-[13px] font-normal text-[#8E8E93] dark:text-[#98989D] tabular-nums">
          {totalItems === 0
            ? 'No items'
            : `${totalItems} ${totalItems === 1 ? 'item' : 'items'}`}
        </span>
      </div>

      <div className="space-y-3">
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
