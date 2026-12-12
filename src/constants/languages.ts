export interface LanguageCourseOption {
  id: string;
  code: string;
  label: string;
}

export interface LanguageOption {
  code: string;
  name: string;
  courses: LanguageCourseOption[];
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: 'SPAN',
    name: 'Spanish',
    courses: [
      { id: 'SPAN1210', code: 'SPAN 1210', label: 'Elementary Spanish I' },
      { id: 'SPAN1220', code: 'SPAN 1220', label: 'Elementary Spanish II' },
      { id: 'SPAN1230', code: 'SPAN 1230', label: 'Intermediate Spanish I' },
      { id: 'SPAN2090', code: 'SPAN 2090', label: 'Intermediate Spanish II' },
    ],
  },
  {
    code: 'FREN',
    name: 'French',
    courses: [
      { id: 'FREN1210', code: 'FREN 1210', label: 'Elementary French I' },
      { id: 'FREN1220', code: 'FREN 1220', label: 'Elementary French II' },
      { id: 'FREN1230', code: 'FREN 1230', label: 'Intermediate French I' },
      { id: 'FREN2090', code: 'FREN 2090', label: 'Intermediate French II' },
    ],
  },
  {
    code: 'GERM',
    name: 'German',
    courses: [
      { id: 'GERM1210', code: 'GERM 1210', label: 'Elementary German I' },
      { id: 'GERM1220', code: 'GERM 1220', label: 'Elementary German II' },
      { id: 'GERM1230', code: 'GERM 1230', label: 'Intermediate German I' },
      { id: 'GERM2090', code: 'GERM 2090', label: 'Intermediate German II' },
    ],
  },
  {
    code: 'ITAL',
    name: 'Italian',
    courses: [
      { id: 'ITAL1210', code: 'ITAL 1210', label: 'Elementary Italian I' },
      { id: 'ITAL1220', code: 'ITAL 1220', label: 'Elementary Italian II' },
      { id: 'ITAL1230', code: 'ITAL 1230', label: 'Intermediate Italian I' },
      { id: 'ITAL2090', code: 'ITAL 2090', label: 'Intermediate Italian II' },
    ],
  },
  {
    code: 'JAPAN',
    name: 'Japanese',
    courses: [
      { id: 'JAPAN1210', code: 'JAPAN 1210', label: 'Elementary Japanese I' },
      { id: 'JAPAN1220', code: 'JAPAN 1220', label: 'Elementary Japanese II' },
      { id: 'JAPAN1230', code: 'JAPAN 1230', label: 'Intermediate Japanese I' },
      { id: 'JAPAN2090', code: 'JAPAN 2090', label: 'Intermediate Japanese II' },
    ],
  },
  {
    code: 'KOREA',
    name: 'Korean',
    courses: [
      { id: 'KOREA1210', code: 'KOREA 1210', label: 'Elementary Korean I' },
      { id: 'KOREA1220', code: 'KOREA 1220', label: 'Elementary Korean II' },
      { id: 'KOREA1230', code: 'KOREA 1230', label: 'Intermediate Korean I' },
      { id: 'KOREA2090', code: 'KOREA 2090', label: 'Intermediate Korean II' },
    ],
  },
  {
    code: 'ARAB',
    name: 'Arabic',
    courses: [
      { id: 'ARAB1210', code: 'ARAB 1210', label: 'Elementary Arabic I' },
      { id: 'ARAB1220', code: 'ARAB 1220', label: 'Elementary Arabic II' },
      { id: 'ARAB1230', code: 'ARAB 1230', label: 'Intermediate Arabic I' },
      { id: 'ARAB2090', code: 'ARAB 2090', label: 'Intermediate Arabic II' },
    ],
  },
  {
    code: 'CHIN',
    name: 'Chinese',
    courses: [
      { id: 'CHIN1210', code: 'CHIN 1210', label: 'Elementary Chinese I' },
      { id: 'CHIN1220', code: 'CHIN 1220', label: 'Elementary Chinese II' },
      { id: 'CHIN1230', code: 'CHIN 1230', label: 'Intermediate Chinese I' },
      { id: 'CHIN2090', code: 'CHIN 2090', label: 'Intermediate Chinese II' },
    ],
  },
  {
    code: 'PORT',
    name: 'Portuguese',
    courses: [
      { id: 'PORT1210', code: 'PORT 1210', label: 'Elementary Portuguese I' },
      { id: 'PORT1220', code: 'PORT 1220', label: 'Elementary Portuguese II' },
      { id: 'PORT1230', code: 'PORT 1230', label: 'Intermediate Portuguese I' },
      { id: 'PORT2090', code: 'PORT 2090', label: 'Intermediate Portuguese II' },
    ],
  },
];

export const ALL_LANGUAGE_COURSE_IDS = LANGUAGE_OPTIONS.flatMap((language) =>
  language.courses.map((course) => course.id),
);

export const LANGUAGE_COURSE_LABELS = Object.fromEntries(
  LANGUAGE_OPTIONS.flatMap((language) =>
    language.courses.map((course) => [course.id, `${course.code} ${course.label}`]),
  ),
);

export function getLanguageOption(languageCode: string): LanguageOption {
  return LANGUAGE_OPTIONS.find((language) => language.code === languageCode) ?? LANGUAGE_OPTIONS[0];
}

export function getCompletedLanguageCourseIds(
  completedCourseIds: string[],
  languageCode: string,
): string[] {
  const currentLanguage = getLanguageOption(languageCode);
  const allowed = new Set(currentLanguage.courses.map((course) => course.id));
  return currentLanguage.courses
    .map((course) => course.id)
    .filter((courseId) => completedCourseIds.includes(courseId) && allowed.has(courseId));
}

export function stripLanguageCourseIds(completedCourseIds: string[]): string[] {
  const languageCourseIds = new Set(ALL_LANGUAGE_COURSE_IDS);
  return completedCourseIds.filter((courseId) => !languageCourseIds.has(courseId));
}

export function getNextLanguageCourse(
  languageCode: string,
  completedCourseIds: string[],
): LanguageCourseOption | null {
  const currentLanguage = getLanguageOption(languageCode);
  return currentLanguage.courses.find((course) => !completedCourseIds.includes(course.id)) ?? null;
}

export function isLanguageRequirementComplete(completedCourseIds: string[], languageCode: string): boolean {
  const currentLanguage = getLanguageOption(languageCode);
  return currentLanguage.courses.some(
    (course) => completedCourseIds.includes(course.id) && Number(course.code.split(' ')[1]) >= 2000,
  );
}
