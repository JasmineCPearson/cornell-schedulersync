import {
  COURSE_LABELS,
  getCanonicalCourse,
  getCourseFulfillmentLabels,
  getCourseUnlockLabels,
  matchHistoryCourseFromText,
} from '../constants/courseCatalog';
import type { LanguageCourseOption } from '../constants/languages';
import {
  getCompletedLanguageCourseIds,
  getLanguageOption,
  getNextLanguageCourse,
  isLanguageRequirementComplete,
  LANGUAGE_OPTIONS,
} from '../constants/languages';
import type { CourseHistoryEntry } from '../types';

export interface HistoryCourseLike {
  courseId: string | null;
  label: string;
}

export interface RequirementCreditCheck {
  id: 'fws' | 'language' | 'pe';
  label: string;
}

export interface RequirementInferenceSnapshot {
  completedCourseIds: string[];
  completedLanguageCourseIds: string[];
  completedLanguageCourseLabels: string[];
  fwsCompleted: number;
  peCoursesCompleted: number;
  languageCode: string;
  languageName: string | null;
  languageRequirementComplete: boolean;
  nextLanguageCourse: LanguageCourseOption | null;
  historyRequirementHighlights: string[];
  historyNextStepLabels: string[];
}

const LANGUAGE_LABELS = Object.fromEntries(
  LANGUAGE_OPTIONS.map((language) => [language.code, language.name]),
) as Record<string, string>;

const LANGUAGE_CODES = new Set(LANGUAGE_OPTIONS.map((language) => language.code));

function extractCoursePrefix(label: string): string | null {
  const match = label.toUpperCase().match(/\b([A-Z]+)\s*\d{4}\b/);
  if (!match) {
    return null;
  }

  return match[1] ?? null;
}

export function inferCourseIdFromHistoryLabel(label: string): string | null {
  return matchHistoryCourseFromText(label)?.courseId ?? null;
}

export function normalizeHistoryEntry(entry: CourseHistoryEntry): CourseHistoryEntry {
  const inferredCourseId = entry.courseId ?? inferCourseIdFromHistoryLabel(entry.label);
  if (inferredCourseId === entry.courseId) {
    return entry;
  }

  return {
    ...entry,
    courseId: inferredCourseId,
  };
}

export function normalizeCourseHistory(history: CourseHistoryEntry[]): CourseHistoryEntry[] {
  return history.map(normalizeHistoryEntry);
}

function resolveCourseId(entry: HistoryCourseLike): string | null {
  return entry.courseId ?? inferCourseIdFromHistoryLabel(entry.label);
}

function inferLanguageCode(entry: HistoryCourseLike): string | null {
  const courseId = resolveCourseId(entry);
  if (courseId) {
    const matchedLanguage = LANGUAGE_OPTIONS.find((language) => courseId.startsWith(language.code));
    if (matchedLanguage) {
      return matchedLanguage.code;
    }
  }

  const prefix = extractCoursePrefix(entry.label);
  if (prefix && LANGUAGE_CODES.has(prefix)) {
    return prefix;
  }

  return null;
}

function isFwsEntry(entry: HistoryCourseLike): boolean {
  const courseId = resolveCourseId(entry);
  const course = courseId ? getCanonicalCourse(courseId) : null;
  const haystack = `${entry.label} ${course?.title ?? ''}`.toUpperCase();
  return /\bFWS\b/.test(haystack);
}

function isPeEntry(entry: HistoryCourseLike): boolean {
  const courseId = resolveCourseId(entry);
  const course = courseId ? getCanonicalCourse(courseId) : null;
  if (course?.fulfills.includes('PE class')) {
    return true;
  }

  return /^PE\s*\d{4}\b/i.test(entry.label.trim());
}

export function getHistoryCreditChecks(entry: HistoryCourseLike): RequirementCreditCheck[] {
  const checks: RequirementCreditCheck[] = [];
  const languageCode = inferLanguageCode(entry);

  if (isFwsEntry(entry)) {
    checks.push({ id: 'fws', label: 'FWS credit' });
  }

  if (languageCode) {
    checks.push({
      id: 'language',
      label: `${LANGUAGE_LABELS[languageCode]} language sequence`,
    });
  }

  if (isPeEntry(entry)) {
    checks.push({ id: 'pe', label: 'PE class' });
  }

  return checks.filter(
    (check, index, items) => items.findIndex((candidate) => candidate.id === check.id) === index,
  );
}

export function deriveCompletedCourseIds(history: CourseHistoryEntry[]): string[] {
  return Array.from(
    new Set(
      normalizeCourseHistory(history).flatMap((entry) =>
        entry.courseId ? [entry.courseId] : [],
      ),
    ),
  );
}

export function inferRequirementSnapshot(
  history: CourseHistoryEntry[],
  manualLanguageCode = '',
): RequirementInferenceSnapshot {
  const normalizedHistory = normalizeCourseHistory(history);
  const completedCourseIds = deriveCompletedCourseIds(normalizedHistory);
  const languageCounts = new Map<string, number>();
  const languageOrder: string[] = [];

  normalizedHistory.forEach((entry) => {
    const languageCode = inferLanguageCode(entry);
    if (!languageCode) {
      return;
    }

    if (!languageCounts.has(languageCode)) {
      languageOrder.push(languageCode);
      languageCounts.set(languageCode, 0);
    }

    languageCounts.set(languageCode, (languageCounts.get(languageCode) ?? 0) + 1);
  });

  const inferredLanguageCode =
    [...languageOrder].sort((left, right) => {
      const leftCount = languageCounts.get(left) ?? 0;
      const rightCount = languageCounts.get(right) ?? 0;

      if (rightCount !== leftCount) {
        return rightCount - leftCount;
      }

      return languageOrder.indexOf(left) - languageOrder.indexOf(right);
    })[0] ?? '';

  const languageCode = inferredLanguageCode || manualLanguageCode;
  const completedLanguageCourseIds = languageCode
    ? getCompletedLanguageCourseIds(completedCourseIds, languageCode)
    : [];
  const languageName = languageCode ? getLanguageOption(languageCode).name : null;
  const nextLanguageCourse = languageCode
    ? getNextLanguageCourse(languageCode, completedLanguageCourseIds)
    : null;
  const languageRequirementComplete = languageCode
    ? isLanguageRequirementComplete(completedLanguageCourseIds, languageCode)
    : false;

  return {
    completedCourseIds,
    completedLanguageCourseIds,
    completedLanguageCourseLabels: completedLanguageCourseIds.map(
      (courseId) => COURSE_LABELS[courseId] ?? courseId,
    ),
    fwsCompleted: Math.min(
      2,
      normalizedHistory.filter((entry) =>
        getHistoryCreditChecks(entry).some((check) => check.id === 'fws'),
      ).length,
    ),
    peCoursesCompleted: Math.min(
      2,
      normalizedHistory.filter((entry) =>
        getHistoryCreditChecks(entry).some((check) => check.id === 'pe'),
      ).length,
    ),
    languageCode,
    languageName,
    languageRequirementComplete,
    nextLanguageCourse,
    historyRequirementHighlights: Array.from(
      new Set(
        normalizedHistory.flatMap((entry) =>
          entry.courseId ? getCourseFulfillmentLabels(entry.courseId) : [],
        ),
      ),
    ),
    historyNextStepLabels: Array.from(
      new Set(
        normalizedHistory.flatMap((entry) =>
          entry.courseId ? getCourseUnlockLabels(entry.courseId) : [],
        ),
      ),
    ),
  };
}
