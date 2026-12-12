export interface PopularCourseOption {
  id: string;
  code: string;
  title: string;
  note: string;
  popularityLabel: string;
}

export const POPULAR_COURSE_OPTIONS: PopularCourseOption[] = [
  {
    id: 'EAS1540',
    code: 'EAS 1540',
    title: 'Introductory Oceanography',
    note: 'Big science lecture with broad appeal and a physical-science angle.',
    popularityLabel: 'Campus staple',
  },
  {
    id: 'PSYCH1101',
    code: 'PSYCH 1101',
    title: 'Introduction to Psychology',
    note: 'Classic large-enrollment elective that many Cornell students know by name.',
    popularityLabel: 'Iconic lecture',
  },
  {
    id: 'ANTHR2310',
    code: 'ANTHR 2310',
    title: 'Chimpanzee Politics',
    note: 'A memorable Cornell favorite that blends primate behavior, culture, and politics.',
    popularityLabel: 'Cult favorite',
  },
  {
    id: 'HADM4300',
    code: 'HADM 4300',
    title: 'Introduction to Wines',
    note: 'A well-known Cornell elective that is often treated as a later-semester bucket-list class.',
    popularityLabel: 'Bucket-list pick',
  },
  {
    id: 'ASTRO1101',
    code: 'ASTRO 1101',
    title: 'The Solar System and Beyond',
    note: 'A space-themed gen-ed option that keeps the elective mix broad and visual.',
    popularityLabel: 'Crowd-pleaser',
  },
];

export const POPULAR_COURSE_LABELS = Object.fromEntries(
  POPULAR_COURSE_OPTIONS.map((course) => [course.id, `${course.code} ${course.title}`]),
);
