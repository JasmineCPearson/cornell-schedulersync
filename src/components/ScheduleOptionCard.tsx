import type { ScheduleOption } from '../types';

interface ScheduleOptionCardProps {
  option: ScheduleOption;
  isActive: boolean;
  onSelect: () => void;
}

export function ScheduleOptionCard({
  option,
  isActive,
  onSelect,
}: ScheduleOptionCardProps) {
  return (
    <article className={`option-card ${isActive ? 'option-card--active' : ''}`}>
      <button
        aria-pressed={isActive}
        className="option-card__action"
        onClick={onSelect}
        type="button"
      >
        <span className="option-card__title option-card__title--compact">{option.title}</span>
      </button>
    </article>
  );
}
