import {
  matchHistoryCourseFromText,
  normalizeCourseSearch,
  searchHistoryCourses,
  type SearchableCourseCatalogEntry,
} from '../constants/courseCatalog';

export interface ParsedTranscriptMatch {
  id: string;
  label: string;
  courseId: string | null;
  grade: string;
  sourceLine: string;
  sourceLabel: string;
}

export interface ParsedTranscriptResult {
  matches: ParsedTranscriptMatch[];
  unmatchedLines: string[];
}

const LETTER_GRADE_PATTERN = /\b(A\+|A-|A|B\+|B-|B|C\+|C-|C|D\+|D-|D|F)\b/g;
const COURSE_CODE_PATTERN = /\b([A-Z]{2,}\s*\d{4})\b/g;

function collapseWhitespace(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

function transcriptLines(text: string) {
  return text
    .split(/\r?\n|[,;]+/g)
    .map((line) => collapseWhitespace(line))
    .filter(Boolean);
}

function extractGrade(value: string) {
  const matches = [...value.toUpperCase().matchAll(LETTER_GRADE_PATTERN)];
  return matches.at(-1)?.[1] ?? '';
}

function candidateWindows(lines: string[], index: number) {
  const previous = lines[index - 1] ?? '';
  const current = lines[index] ?? '';
  const next = lines[index + 1] ?? '';

  return [
    current,
    collapseWhitespace(`${current} ${next}`),
    collapseWhitespace(`${previous} ${current}`),
    collapseWhitespace(`${previous} ${current} ${next}`),
  ].filter(Boolean);
}

function matchFromCourseCode(code: string) {
  return matchHistoryCourseFromText(code) ?? searchHistoryCourses(code, 1)[0] ?? null;
}

function matchWindow(windowText: string): SearchableCourseCatalogEntry | null {
  const exactMatch = matchHistoryCourseFromText(windowText);
  if (exactMatch) {
    return exactMatch;
  }

  for (const match of windowText.toUpperCase().matchAll(COURSE_CODE_PATTERN)) {
    const code = collapseWhitespace(match[1] ?? '');
    const codeMatch = matchFromCourseCode(code);
    if (codeMatch) {
      return codeMatch;
    }
  }

  const searchMatch = searchHistoryCourses(windowText, 1)[0] ?? null;
  return searchMatch;
}

export function parseTranscriptText(
  text: string,
  sourceLabel = 'Transcript import',
): ParsedTranscriptResult {
  const lines = transcriptLines(text);
  const matches: ParsedTranscriptMatch[] = [];
  const unmatchedLines = new Set<string>();
  const seenMatches = new Set<string>();

  lines.forEach((line, index) => {
    const windows = candidateWindows(lines, index);
    const matchedCourse = windows.map(matchWindow).find(Boolean) ?? null;
    const lineHasCourseCode = [...line.toUpperCase().matchAll(COURSE_CODE_PATTERN)].length > 0;

    if (!matchedCourse) {
      if (lineHasCourseCode) {
        unmatchedLines.add(line);
      }
      return;
    }

    const dedupeKey = matchedCourse.courseId ?? normalizeCourseSearch(matchedCourse.label);
    if (seenMatches.has(dedupeKey)) {
      return;
    }

    seenMatches.add(dedupeKey);
    matches.push({
      id: `${dedupeKey}-${matches.length}`,
      label: matchedCourse.label,
      courseId: matchedCourse.courseId,
      grade: extractGrade(windows.join(' ')),
      sourceLine: windows.find((window) =>
        window.toUpperCase().includes(matchedCourse.code.toUpperCase().replace(/\s+/g, ' ')),
      ) ?? line,
      sourceLabel,
    });
  });

  return {
    matches,
    unmatchedLines: Array.from(unmatchedLines).slice(0, 8),
  };
}
