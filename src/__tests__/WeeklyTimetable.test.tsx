import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WeeklyTimetable } from '../components/WeeklyTimetable';
import type { ScheduleOption } from '../types';

describe('WeeklyTimetable', () => {
  it('uses a compact short-event layout for 50 minute meetings so the time stays visible', () => {
    const option: ScheduleOption = {
      id: 'test-option',
      title: 'Short class test',
      summary: 'Short class layout check',
      focusLabel: 'Test',
      totalCredits: 3,
      warnings: [],
      courses: [
        {
          id: 'SPAN1230',
          code: 'SPAN 1230',
          title: 'Elementary Spanish III',
          description: 'Continues introductory Spanish with reading, writing, and conversation practice.',
          credits: 3,
          instructor: 'Staff',
          meetingPattern: [{ day: 'Mon', start: '09:05', end: '09:55' }],
          meetingSummary: 'Mon 9:05 AM - 9:55 AM',
          tags: [],
          distributionCodes: [],
          communitySignal: {
            difficultyLabel: 'Moderate',
            sentimentLabel: 'Positive',
            workloadLabel: 'Steady',
            summary: 'Test signal',
            sources: [],
          },
          availability: 'open',
          availabilityLabel: 'Open',
          reason: 'Test reason',
        },
      ],
    };

    const { container } = render(<WeeklyTimetable option={option} term="Fall 2026" />);

    expect(screen.getByText(/9:05am - 9:55am/i)).toBeInTheDocument();
    expect(
      screen.getByText(/click class for more info/i, { selector: '.timetable-shell__hint' }),
    ).toBeInTheDocument();
    expect(container.querySelector('.timetable__event--short')).not.toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: /span 1230 elementary spanish iii 9:05am to 9:55am/i }),
    );

    expect(screen.getByText(/continues introductory spanish/i)).toBeInTheDocument();
    expect(screen.getByText(/3 credits • mon 9:05 am - 9:55 am/i)).toBeInTheDocument();
  });
});
