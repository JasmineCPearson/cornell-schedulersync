import { useEffect, useMemo, useState } from 'react';
import type { ScheduleOption } from '../types';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const;
const START_MINUTES = 8 * 60;
const END_MINUTES = 17 * 60;
const TIMELINE_MINUTES = END_MINUTES - START_MINUTES;
const HOURS = Array.from({ length: 10 }, (_, index) => START_MINUTES + index * 60);

function toMinutes(timeText: string): number {
  const [hours, minutes] = timeText.split(':').map(Number);
  return hours * 60 + minutes;
}

function formatHourLabel(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const suffix = hours < 12 ? 'am' : 'pm';
  const displayHour = hours % 12 || 12;
  return `${displayHour}${suffix}`;
}

function formatTimeLabel(timeText: string): string {
  const [hours, minutes] = timeText.split(':').map(Number);
  const suffix = hours < 12 ? 'am' : 'pm';
  const displayHour = hours % 12 || 12;
  return `${displayHour}:${minutes.toString().padStart(2, '0')}${suffix}`;
}

function formatCompactCreditsLabel(credits: number): string {
  return `${credits} cr`;
}

function toPosition(totalMinutes: number): number {
  return ((totalMinutes - START_MINUTES) / TIMELINE_MINUTES) * 100;
}

function compactEventClass(durationMinutes: number): string {
  if (durationMinutes <= 55) {
    return ' timetable__event--short';
  }
  if (durationMinutes < 75) {
    return ' timetable__event--compact';
  }
  return '';
}

interface WeeklyTimetableProps {
  option: ScheduleOption;
  term: string;
}

export function WeeklyTimetable({ option, term }: WeeklyTimetableProps) {
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const selectedCourse = useMemo(
    () => option.courses.find((course) => course.id === selectedCourseId) ?? null,
    [option.courses, selectedCourseId],
  );

  useEffect(() => {
    setSelectedCourseId(null);
  }, [option.id]);

  return (
    <section className="panel timetable-panel">
      <div className="panel__header">
        <div>
          <p className="eyebrow">Recommended Schedule</p>
          <h2>Scheduler</h2>
        </div>
      </div>

      <div className="timetable-shell timetable-shell--scheduler">
        <div className="scheduler-toolbar">
          <button className="scheduler-toolbar__select" type="button">
            {option.title}
          </button>

          <div className="scheduler-toolbar__summary">
            <strong>{option.courses.length}</strong> Courses <strong>{option.totalCredits}</strong>{' '}
            Credits
          </div>

          <div className="scheduler-toolbar__term">{term}</div>
        </div>

        <p className="timetable-shell__meta">{option.summary}</p>
        <p className="timetable-shell__hint">Click class for more info</p>

        <div className="timetable">
          <div className="timetable__corner" />
          {DAYS.map((day) => (
            <div className="timetable__header" key={day}>
              {day}
            </div>
          ))}

          <div className="timetable__times">
            {HOURS.map((time) => (
              <span
                className="timetable__time-label"
                key={time}
                style={{ top: `${toPosition(time)}%` }}
              >
                {formatHourLabel(time)}
              </span>
            ))}
          </div>

          {DAYS.map((day) => (
            <div className="timetable__day" key={day}>
              {HOURS.map((time) => (
                <span
                  className="timetable__hour-line"
                  key={`${day}-${time}`}
                  style={{ top: `${toPosition(time)}%` }}
                />
              ))}

              {option.courses.flatMap((course, courseIndex) =>
                course.meetingPattern
                  .filter((meeting) => meeting.day === day)
                  .map((meeting) => {
                    const durationMinutes = toMinutes(meeting.end) - toMinutes(meeting.start);
                    const top = toPosition(toMinutes(meeting.start));
                    const height = (durationMinutes / TIMELINE_MINUTES) * 100;

                    return (
                      <button
                        aria-label={`${course.code} ${course.title} ${formatTimeLabel(meeting.start)} to ${formatTimeLabel(meeting.end)}`}
                        aria-pressed={selectedCourseId === course.id}
                        className={`timetable__event timetable__event--tone-${courseIndex % 5}${compactEventClass(durationMinutes)}${
                          selectedCourseId === course.id ? ' timetable__event--active' : ''
                        }`}
                        key={`${course.id}-${day}-${meeting.start}`}
                        onClick={() => setSelectedCourseId(course.id)}
                        style={{ top: `${top}%`, height: `${height}%` }}
                        title={`${course.code} ${course.title} • ${formatTimeLabel(meeting.start)} - ${formatTimeLabel(meeting.end)}`}
                        type="button"
                      >
                        <strong>{course.code} · {formatCompactCreditsLabel(course.credits)}</strong>
                        <span className="timetable__event-title">{course.title}</span>
                        <span className="timetable__event-time">
                          {formatTimeLabel(meeting.start)} - {formatTimeLabel(meeting.end)}
                        </span>
                      </button>
                    );
                  }),
              )}
            </div>
          ))}
        </div>

        <div aria-live="polite" className="timetable-detail">
          {selectedCourse ? (
            <>
              <p className="eyebrow">Class detail</p>
              <h3>
                {selectedCourse.code} {selectedCourse.title}
              </h3>
              <p className="timetable-detail__meta">
                {selectedCourse.credits} credits •{' '}
                {selectedCourse.meetingSummary || 'Meeting time not listed'}
              </p>
              <p>
                {selectedCourse.description ||
                  'Course description is not available in this demo yet.'}
              </p>
            </>
          ) : (
            <>
              <p className="eyebrow">Class detail</p>
              <h3>Click class for more info</h3>
              <p>
                Select any class block on the schedule to see the class name, credits, meeting
                time, and catalog description here.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
