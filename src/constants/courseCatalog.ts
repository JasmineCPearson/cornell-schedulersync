import { CORNELL_FA26_ROSTER, CORNELL_FA26_ROSTER_COURSES } from './cornellRoster';
import { LANGUAGE_OPTIONS } from './languages';

export interface CanonicalCourseCatalogEntry {
  courseId: string;
  code: string;
  title: string;
  fulfills: string[];
  distributionCodes: string[];
  nextCourseIds: string[];
  aliases?: string[];
}

export interface SearchableCourseCatalogEntry {
  id: string;
  courseId: string | null;
  code: string;
  title: string;
  label: string;
  fulfills: string[];
  distributionCodes: string[];
  nextCourseIds: string[];
  aliases?: string[];
  source: 'planner' | 'roster';
  sourceLabel: string;
  subject?: string;
  subjectDescription?: string;
}

export interface InfoCoreQuickAddButton {
  id: string;
  label: string;
  searchEntryId: string;
  note: string;
}

const BASE_COURSE_CATALOG: CanonicalCourseCatalogEntry[] = [
  {
    courseId: 'INFO1200',
    code: 'INFO 1200',
    title: 'Information Ethics, Law, and Policy',
    fulfills: ['INFO foundation core'],
    distributionCodes: ['ETM-AS'],
    nextCourseIds: ['INFO2450', 'INFO3170'],
  },
  {
    courseId: 'INFO1260',
    code: 'INFO 1260',
    title: 'Choices and Consequences in Computing',
    fulfills: ['INFO foundation core'],
    distributionCodes: ['SCD-AS'],
    nextCourseIds: ['INFO2450', 'INFO3170'],
  },
  {
    courseId: 'INFO1300',
    code: 'INFO 1300',
    title: 'Introductory Design and Programming for the Web',
    fulfills: ['INFO core', 'Web and design foundation'],
    distributionCodes: ['SCD-AS'],
    nextCourseIds: ['INFO3160', 'INFO3450'],
  },
  {
    courseId: 'INFO2450',
    code: 'INFO 2450',
    title: 'Communication and Technology',
    fulfills: ['INFO core', 'Human-centered communication foundation'],
    distributionCodes: ['SSC-AS'],
    nextCourseIds: ['INFO3170', 'INFO3312'],
  },
  {
    courseId: 'INFO2850',
    code: 'INFO 2850',
    title: 'Networks',
    fulfills: ['Networks core'],
    distributionCodes: ['SSC-AS'],
    nextCourseIds: ['INFO3900'],
    aliases: ['INFO 2040|Networks'],
  },
  {
    courseId: 'INFO2950',
    code: 'INFO 2950',
    title: 'Introduction to Data Science',
    fulfills: ['INFO data core', 'Data science launch course'],
    distributionCodes: ['SDS-AS'],
    nextCourseIds: ['INFO3312', 'INFO3350', 'INFO3900'],
    aliases: ['INFO 2951|Introduction to Data Science with R'],
  },
  {
    courseId: 'CS1110',
    code: 'CS 1110',
    title: 'Introduction to Computing: A Design and Development Perspective',
    fulfills: ['Programming requirement'],
    distributionCodes: ['SMR-AS'],
    nextCourseIds: ['CS2024', 'CS2110', 'CS2800'],
    aliases: ['CS 1112|Introduction to Computing: An Engineering and Science Perspective'],
  },
  {
    courseId: 'STSCI2100',
    code: 'STSCI 2100',
    title: 'Introductory Statistics and Data Science',
    fulfills: ['Statistics requirement'],
    distributionCodes: ['SDS-AS'],
    nextCourseIds: ['INFO3900'],
  },
  {
    courseId: 'MATH1110',
    code: 'MATH 1110',
    title: 'Calculus I',
    fulfills: ['Calculus requirement'],
    distributionCodes: ['SMR-AS'],
    nextCourseIds: ['MATH1120', 'CS2800'],
  },
  {
    courseId: 'MATH1120',
    code: 'MATH 1120',
    title: 'Calculus II',
    fulfills: ['Additional calculus depth'],
    distributionCodes: ['SMR-AS'],
    nextCourseIds: ['CS2800'],
  },
  {
    courseId: 'CS2024',
    code: 'CS 2024',
    title: 'C++ Programming',
    fulfills: ['Programming depth elective'],
    distributionCodes: [],
    nextCourseIds: ['CS2110'],
  },
  {
    courseId: 'CS2110',
    code: 'CS 2110',
    title: 'Object-Oriented Programming and Data Structures',
    fulfills: ['Upper-level programming foundation'],
    distributionCodes: [],
    nextCourseIds: ['CS2800'],
  },
  {
    courseId: 'CS2800',
    code: 'CS 2800',
    title: 'Mathematical Foundations of Computing',
    fulfills: ['Discrete math foundation'],
    distributionCodes: ['SMR-AS'],
    nextCourseIds: ['INFO3900'],
  },
  {
    courseId: 'INFO3160',
    code: 'INFO 3160',
    title: 'AI-Assisted Programming Design',
    fulfills: ['Approved INFO elective', 'AI-focused elective'],
    distributionCodes: [],
    nextCourseIds: ['INFO3450'],
  },
  {
    courseId: 'INFO3170',
    code: 'INFO 3170',
    title: 'Understanding AI and Society',
    fulfills: ['Approved INFO elective', 'AI and society elective'],
    distributionCodes: [],
    nextCourseIds: ['INFO3900'],
  },
  {
    courseId: 'INFO3312',
    code: 'INFO 3312',
    title: 'Data Communication',
    fulfills: ['Data science concentration option'],
    distributionCodes: [],
    nextCourseIds: ['INFO3900'],
  },
  {
    courseId: 'INFO3350',
    code: 'INFO 3350',
    title: 'Text Mining History and Literature',
    fulfills: ['Data science concentration option'],
    distributionCodes: ['SDS-AS'],
    nextCourseIds: ['INFO3900'],
  },
  {
    courseId: 'INFO3450',
    code: 'INFO 3450',
    title: 'Human-Computer Interaction Design',
    fulfills: ['Approved INFO elective', 'Design concentration-friendly elective'],
    distributionCodes: [],
    nextCourseIds: [],
  },
  {
    courseId: 'INFO3900',
    code: 'INFO 3900',
    title: 'Causal Inference',
    fulfills: ['Data science concentration option', 'Advanced statistics elective'],
    distributionCodes: [],
    nextCourseIds: [],
  },
  {
    courseId: 'ENGL1167',
    code: 'ENGL 1167',
    title: 'FWS: Writing Data, Culture, and Technology',
    fulfills: ['First-Year Writing Seminar'],
    distributionCodes: ['ALC-AS'],
    nextCourseIds: [],
  },
  {
    courseId: 'STS3440',
    code: 'STS 3440',
    title: 'Data Ethics in Society',
    fulfills: ['Approved elective'],
    distributionCodes: ['ETM-AS'],
    nextCourseIds: ['INFO3170'],
  },
  {
    courseId: 'DEA1500',
    code: 'DEA 1500',
    title: 'Design Thinking and Visual Communication',
    fulfills: ['Design-oriented elective'],
    distributionCodes: ['ALC-AS'],
    nextCourseIds: ['INFO3450'],
  },
  {
    courseId: 'HIST1200',
    code: 'HIST 1200',
    title: 'Global Histories of Science and Technology',
    fulfills: ['Humanities elective'],
    distributionCodes: ['HST-AS', 'GLC-AS'],
    nextCourseIds: [],
  },
  {
    courseId: 'AMST1595',
    code: 'AMST 1595',
    title: 'Power, Identity, and Everyday Media',
    fulfills: ['Humanities elective'],
    distributionCodes: ['SCD-AS', 'GLC-AS'],
    nextCourseIds: [],
  },
  {
    courseId: 'ASTRO1101',
    code: 'ASTRO 1101',
    title: 'The Solar System and Beyond',
    fulfills: ['Science elective'],
    distributionCodes: ['PHS-AS'],
    nextCourseIds: [],
  },
  {
    courseId: 'EAS1540',
    code: 'EAS 1540',
    title: 'Introductory Oceanography',
    fulfills: ['Popular science elective'],
    distributionCodes: ['PHS-AS'],
    nextCourseIds: [],
  },
  {
    courseId: 'PSYCH1101',
    code: 'PSYCH 1101',
    title: 'Introduction to Psychology',
    fulfills: ['Popular social science elective'],
    distributionCodes: ['SSC-AS'],
    nextCourseIds: [],
  },
  {
    courseId: 'ANTHR2310',
    code: 'ANTHR 2310',
    title: 'The Natural History of Chimpanzees and the Origins of Politics',
    fulfills: ['Popular science elective'],
    distributionCodes: ['BIO-AS'],
    nextCourseIds: [],
  },
  {
    courseId: 'HADM4300',
    code: 'HADM 4300',
    title: 'Introduction to Wines',
    fulfills: ['Popular free elective'],
    distributionCodes: [],
    nextCourseIds: [],
  },
  {
    courseId: 'PE1100',
    code: 'PE 1100',
    title: 'Beginning Swimming',
    fulfills: ['PE class'],
    distributionCodes: [],
    nextCourseIds: ['PE1261', 'PE1609'],
  },
  {
    courseId: 'PE1261',
    code: 'PE 1261',
    title: 'Fitness and Conditioning',
    fulfills: ['PE class'],
    distributionCodes: [],
    nextCourseIds: [],
  },
  {
    courseId: 'PE1609',
    code: 'PE 1609',
    title: 'Geocaching',
    fulfills: ['PE class'],
    distributionCodes: [],
    nextCourseIds: [],
  },
];

const LANGUAGE_COURSE_CATALOG: CanonicalCourseCatalogEntry[] = LANGUAGE_OPTIONS.flatMap(
  (language) =>
    language.courses.map((course, index) => ({
      courseId: course.id,
      code: course.code,
      title: course.label,
      fulfills: [`${language.name} language sequence`],
      distributionCodes: [],
      nextCourseIds: language.courses
        .slice(index + 1, index + 2)
        .map((nextCourse) => nextCourse.id),
    })),
);

export const CANONICAL_COURSE_CATALOG: CanonicalCourseCatalogEntry[] = [
  ...BASE_COURSE_CATALOG,
  ...LANGUAGE_COURSE_CATALOG,
];

function buildLabel(code: string, title: string) {
  return `${code} ${title}`;
}

export function normalizeCourseSearch(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function compactCourseSearch(value: string): string {
  return normalizeCourseSearch(value).replace(/\s+/g, '');
}

function buildSearchEntry(
  entry: CanonicalCourseCatalogEntry,
  id: string,
  code: string,
): SearchableCourseCatalogEntry {
  return {
    id,
    courseId: entry.courseId,
    code,
    title: entry.title,
    label: buildLabel(code, entry.title),
    fulfills: entry.fulfills,
    distributionCodes: entry.distributionCodes,
    nextCourseIds: entry.nextCourseIds,
    aliases: entry.aliases,
    source: 'planner',
    sourceLabel: 'Planner-aware Cornell match',
  };
}

export const COURSE_LABELS = Object.fromEntries(
  CANONICAL_COURSE_CATALOG.map((course) => [course.courseId, buildLabel(course.code, course.title)]),
);

const CANONICAL_COURSE_MAP = Object.fromEntries(
  CANONICAL_COURSE_CATALOG.map((course) => [course.courseId, course]),
) as Record<string, CanonicalCourseCatalogEntry>;

const PLANNER_SEARCHABLE_HISTORY_COURSES: SearchableCourseCatalogEntry[] =
  CANONICAL_COURSE_CATALOG.flatMap((entry) => {
    const canonicalEntry = buildSearchEntry(entry, entry.courseId, entry.code);
    const aliasEntries = (entry.aliases ?? []).map((alias) => {
      const [rawAliasCode, rawAliasTitle] = alias.split('|');
      const aliasCode = rawAliasCode.toUpperCase().includes(' ')
        ? rawAliasCode
        : rawAliasCode.toUpperCase().replace(/([A-Z]+)(\d{4})/, '$1 $2');
      const aliasTitle = rawAliasTitle ?? entry.title;

      return {
        id: `${entry.courseId}::${aliasCode}`,
        courseId: entry.courseId,
        code: aliasCode,
        title: aliasTitle,
        label: buildLabel(aliasCode, aliasTitle),
        fulfills: entry.fulfills,
        distributionCodes: entry.distributionCodes,
        nextCourseIds: entry.nextCourseIds,
        aliases: entry.aliases,
        source: 'planner' as const,
        sourceLabel: 'Planner-aware Cornell match',
      };
    });

    return [canonicalEntry, ...aliasEntries];
  });

const PLANNER_CODE_KEYS = new Set(
  PLANNER_SEARCHABLE_HISTORY_COURSES.map((course) => compactCourseSearch(course.code)),
);
const PLANNER_LABEL_KEYS = new Set(
  PLANNER_SEARCHABLE_HISTORY_COURSES.map((course) => normalizeCourseSearch(course.label)),
);

const ROSTER_SEARCHABLE_HISTORY_COURSES: SearchableCourseCatalogEntry[] =
  CORNELL_FA26_ROSTER_COURSES.filter(
    (course) =>
      !PLANNER_CODE_KEYS.has(compactCourseSearch(course.code)) &&
      !PLANNER_LABEL_KEYS.has(normalizeCourseSearch(buildLabel(course.code, course.title))),
  ).map((course) => ({
    id: course.id,
    courseId: null,
    code: course.code,
    title: course.title,
    label: buildLabel(course.code, course.title),
    fulfills: [],
    distributionCodes: [],
    nextCourseIds: [],
    source: 'roster',
    sourceLabel: 'Official Cornell Fall 2026 roster match',
    subject: course.subject,
    subjectDescription: course.subjectDescription,
  }));

export const FALL_2026_ROSTER_COURSE_COUNT = CORNELL_FA26_ROSTER.courseCount;
export const FALL_2026_ROSTER_SOURCE_URL = CORNELL_FA26_ROSTER.sourceUrl;

export const SEARCHABLE_HISTORY_COURSES: SearchableCourseCatalogEntry[] = [
  ...PLANNER_SEARCHABLE_HISTORY_COURSES,
  ...ROSTER_SEARCHABLE_HISTORY_COURSES,
];

const SEARCHABLE_COURSE_MAP = Object.fromEntries(
  SEARCHABLE_HISTORY_COURSES.map((course) => [course.id, course]),
) as Record<string, SearchableCourseCatalogEntry>;

export function getCanonicalCourse(courseId: string): CanonicalCourseCatalogEntry | null {
  return CANONICAL_COURSE_MAP[courseId] ?? null;
}

export function getSearchableHistoryCourse(courseId: string): SearchableCourseCatalogEntry | null {
  return SEARCHABLE_COURSE_MAP[courseId] ?? null;
}

export const INFO_CORE_QUICK_ADD_BUTTONS: InfoCoreQuickAddButton[] = [
  {
    id: 'info-1200',
    label: 'INFO 1200',
    searchEntryId: 'INFO1200',
    note: 'Info foundation',
  },
  {
    id: 'info-1260',
    label: 'INFO 1260',
    searchEntryId: 'INFO1260',
    note: 'Info foundation',
  },
  {
    id: 'info-1300',
    label: 'INFO 1300',
    searchEntryId: 'INFO1300',
    note: 'Core',
  },
  {
    id: 'info-2450',
    label: 'INFO 2450',
    searchEntryId: 'INFO2450',
    note: 'Core',
  },
  {
    id: 'info-2040',
    label: 'INFO 2040',
    searchEntryId: 'INFO2850::INFO 2040',
    note: 'Networks equivalent',
  },
  {
    id: 'info-2850',
    label: 'INFO 2850',
    searchEntryId: 'INFO2850',
    note: 'Networks core',
  },
  {
    id: 'info-2950',
    label: 'INFO 2950',
    searchEntryId: 'INFO2950',
    note: 'Data core',
  },
  {
    id: 'info-2951',
    label: 'INFO 2951',
    searchEntryId: 'INFO2950::INFO 2951',
    note: 'R equivalent',
  },
];

function entrySearchTokens(entry: SearchableCourseCatalogEntry) {
  return [
    entry.code,
    entry.title,
    entry.label,
    entry.subject ?? '',
    entry.subjectDescription ?? '',
    entry.sourceLabel,
    ...entry.fulfills,
    ...entry.distributionCodes,
    ...(entry.aliases ?? []),
  ];
}

function scoreHistoryCourseMatch(entry: SearchableCourseCatalogEntry, query: string) {
  if (!query) {
    return 0;
  }

  const compactQuery = query.replace(/\s+/g, '');
  let score = 0;

  for (const token of entrySearchTokens(entry)) {
    const normalizedToken = normalizeCourseSearch(token);
    const compactToken = compactCourseSearch(token);

    if (!normalizedToken) {
      continue;
    }

    if (normalizedToken === query || compactToken === compactQuery) {
      score = Math.max(score, 120);
      continue;
    }

    if (normalizedToken.startsWith(query) || compactToken.startsWith(compactQuery)) {
      score = Math.max(score, 90);
      continue;
    }

    if (normalizedToken.includes(query) || compactToken.includes(compactQuery)) {
      score = Math.max(score, 70);
      continue;
    }
  }

  if (entry.courseId === entry.id) {
    score += 2;
  }
  if (entry.source === 'planner') {
    score += 1;
  }

  return score;
}

export function searchHistoryCourses(query: string, limit = 10): SearchableCourseCatalogEntry[] {
  const normalizedQuery = normalizeCourseSearch(query);
  if (!normalizedQuery) {
    return SEARCHABLE_HISTORY_COURSES.filter((course) =>
      ['INFO1300', 'INFO2450', 'CS1110', 'STSCI2100', 'MATH1110', 'SPAN1210'].includes(course.id),
    );
  }

  return SEARCHABLE_HISTORY_COURSES.map((entry) => ({
    entry,
    score: scoreHistoryCourseMatch(entry, normalizedQuery),
  }))
    .filter((item) => item.score > 0)
    .sort(
      (left, right) =>
        right.score - left.score ||
        Number(left.entry.source === 'roster') - Number(right.entry.source === 'roster') ||
        left.entry.label.localeCompare(right.entry.label),
    )
    .slice(0, limit)
    .map((item) => item.entry);
}

export function matchHistoryCourseFromText(query: string): SearchableCourseCatalogEntry | null {
  const normalizedQuery = normalizeCourseSearch(query);
  if (!normalizedQuery) {
    return null;
  }

  const exactMatches = SEARCHABLE_HISTORY_COURSES.filter((entry) =>
    entrySearchTokens(entry).some((token) => {
      const normalizedToken = normalizeCourseSearch(token);
      return (
        normalizedToken === normalizedQuery ||
        compactCourseSearch(token) === normalizedQuery.replace(/\s+/g, '')
      );
    }),
  ).sort(
    (left, right) =>
      Number(left.source === 'roster') - Number(right.source === 'roster') ||
      left.label.localeCompare(right.label),
  );

  return exactMatches[0] ?? null;
}

export function getCourseUnlockLabels(courseId: string): string[] {
  const course = getCanonicalCourse(courseId);
  if (!course) {
    return [];
  }

  return course.nextCourseIds
    .map((nextCourseId) => COURSE_LABELS[nextCourseId])
    .filter(Boolean);
}

export function getCourseFulfillmentLabels(courseId: string): string[] {
  const course = getCanonicalCourse(courseId);
  if (!course) {
    return [];
  }

  return [...course.fulfills, ...course.distributionCodes];
}
