import { describe, expect, it } from 'vitest';
import type { PlannerWorkspaceState } from '../types';
import {
  STORAGE_KEY,
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from '../utils/storage';

const sampleState: PlannerWorkspaceState = {
  mode: 'solo',
  profile: {
    college: 'Arts & Sciences',
    major: 'Information Science',
    concentration: 'Data Science',
    classYear: 'Rising Sophomore',
    term: 'Fall 2026',
    maxCredits: 15,
    languageCode: 'SPAN',
    courseHistory: [
      {
        id: 'history-1',
        courseId: 'INFO1300',
        label: 'INFO 1300',
        grade: 'A-',
      },
    ],
    completedCourseIds: ['INFO1300', 'INFO2450', 'SPAN1210', 'SPAN1220'],
    completedDistributionCodes: ['ALC-AS', 'SSC-AS'],
    popularCourseIds: ['EAS1540'],
    preferenceTags: ['data'],
    priorCreditIds: ['AP_ENGLISH_5'],
    otherApprovedCredits: 6,
    fwsCompleted: 1,
    peCoursesCompleted: 2,
  },
  partnerProfile: null,
  filledCourseIds: [],
  messages: [{ role: 'assistant', content: 'hello' }],
  latestPlan: null,
  lastPrompt: 'draft me a plan',
  lastSubmittedPrompt: null,
  selectedOptionId: null,
};

describe('storage helpers', () => {
  it('round-trips workspace state through localStorage', () => {
    clearWorkspaceState();
    saveWorkspaceState(sampleState);

    expect(loadWorkspaceState()).toEqual(sampleState);
  });

  it('returns null when persisted JSON is invalid', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-json');

    expect(loadWorkspaceState()).toBeNull();
  });
});
