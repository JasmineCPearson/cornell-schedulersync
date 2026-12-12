import { useEffect, useId, useRef, useState } from 'react';
import type { CourseRecommendation } from '../types';

interface RecommendationCarouselProps {
  recommendations: CourseRecommendation[];
  filledCourseIds: string[];
  courseLabels: Record<string, string>;
  isLoading: boolean;
  onSimulateFill: (courseId: string, courseCode: string) => void;
}

function difficultyScale(label: CourseRecommendation['communitySignal']['difficultyLabel']) {
  switch (label) {
    case 'Lighter':
      return 3;
    case 'Challenging':
      return 8;
    case 'Moderate':
    default:
      return 6;
  }
}

function formatCreditsLabel(credits: number) {
  return `${credits} credit${credits === 1 ? '' : 's'}`;
}

export function RecommendationCarousel({
  recommendations,
  filledCourseIds,
  courseLabels,
  isLoading,
  onSimulateFill,
}: RecommendationCarouselProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const carouselLabelId = useId();
  const [activeIndex, setActiveIndex] = useState(0);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(recommendations.length > 1);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }

    const syncViewport = () => {
      const maxScrollLeft = viewport.scrollWidth - viewport.clientWidth;
      setCanScrollPrev(viewport.scrollLeft > 8);
      setCanScrollNext(viewport.scrollLeft < maxScrollLeft - 8);

      const cards = Array.from(viewport.children) as HTMLElement[];
      if (!cards.length) {
        setActiveIndex(0);
        return;
      }

      const viewportCenter = viewport.scrollLeft + viewport.clientWidth / 2;
      let closestIndex = 0;
      let closestDistance = Number.POSITIVE_INFINITY;

      cards.forEach((card, index) => {
        const cardCenter = card.offsetLeft + card.offsetWidth / 2;
        const distance = Math.abs(cardCenter - viewportCenter);

        if (distance < closestDistance) {
          closestDistance = distance;
          closestIndex = index;
        }
      });

      setActiveIndex(closestIndex);
    };

    if (typeof viewport.scrollTo === 'function') {
      viewport.scrollTo({ left: 0, behavior: 'auto' });
    } else {
      viewport.scrollLeft = 0;
    }
    syncViewport();

    viewport.addEventListener('scroll', syncViewport, { passive: true });
    window.addEventListener('resize', syncViewport);

    return () => {
      viewport.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
    };
  }, [recommendations]);

  function jumpToRecommendation(index: number) {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }

    const targetCard = viewport.children.item(index);
    if (targetCard instanceof HTMLElement) {
      if (typeof targetCard.scrollIntoView === 'function') {
        targetCard.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'start',
        });
      } else {
        viewport.scrollLeft = targetCard.offsetLeft;
      }
    }
  }

  function scrollViewport(direction: 'prev' | 'next') {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }

    const horizontalOffset =
      direction === 'next' ? viewport.clientWidth * 0.88 : viewport.clientWidth * -0.88;

    if (typeof viewport.scrollBy === 'function') {
      viewport.scrollBy({
        left: horizontalOffset,
        behavior: 'smooth',
      });
    } else {
      viewport.scrollLeft += horizontalOffset;
    }
  }

  return (
    <section className="panel recommendation-carousel-panel">
      <div className="panel__header recommendation-carousel-panel__header">
        <div>
          <p className="eyebrow">Course Fits</p>
          <h2 id={carouselLabelId}>Recommended Courses</h2>
        </div>

        <div className="recommendation-carousel__controls">
          <span className="recommendation-carousel__count">
            {recommendations.length ? `${activeIndex + 1} of ${recommendations.length}` : '0 of 0'}
          </span>
          <button
            aria-label="Previous recommended course"
            className="carousel-nav"
            disabled={!canScrollPrev}
            onClick={() => scrollViewport('prev')}
            type="button"
          >
            ←
          </button>
          <button
            aria-label="Next recommended course"
            className="carousel-nav"
            disabled={!canScrollNext}
            onClick={() => scrollViewport('next')}
            type="button"
          >
            →
          </button>
        </div>
      </div>

      {filledCourseIds.length ? (
        <div className="chip-row">
          {filledCourseIds.map((courseId) => (
            <span className="summary-chip" key={courseId}>
              {courseLabels[courseId] ?? courseId} marked full
            </span>
          ))}
        </div>
      ) : null}

      <div
        aria-labelledby={carouselLabelId}
        className="recommendation-carousel"
        ref={viewportRef}
      >
        {recommendations.map((course) => (
          <article className="recommendation-card recommendation-card--carousel" key={course.id}>
            <div className="recommendation-card__header">
              <div>
                <p className="recommendation-card__code">{course.code}</p>
                <h3>{course.title}</h3>
                <p className="recommendation-card__credits">{formatCreditsLabel(course.credits)}</p>
              </div>
              <span className="score-badge">
                {difficultyScale(course.communitySignal.difficultyLabel)}/10 difficulty
              </span>
            </div>
            <p className="recommendation-card__meta">
              {course.meetingSummary || 'Meeting time not listed'}
            </p>
            <div className="recommendation-card__footer">
              <span className={`availability-pill availability-pill--${course.availability}`}>
                {course.availabilityLabel}
              </span>
              <button
                className="ghost-button"
                disabled={isLoading || course.availability === 'full'}
                onClick={() => onSimulateFill(course.id, course.code)}
                type="button"
              >
                {course.availability === 'full' ? 'Already full' : 'Simulate fill'}
              </button>
            </div>
          </article>
        ))}
      </div>

      {recommendations.length > 1 ? (
        <div aria-label="Recommended course slides" className="recommendation-carousel__dots">
          {recommendations.map((course, index) => (
            <button
              aria-label={`Go to ${course.code}`}
              className={`recommendation-carousel__dot ${
                index === activeIndex ? 'recommendation-carousel__dot--active' : ''
              }`}
              key={course.id}
              onClick={() => jumpToRecommendation(index)}
              type="button"
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
