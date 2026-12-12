import type { CollegeName } from '../types';

export interface DistributionCategory {
  code: string;
  label: string;
}

export interface CollegeRequirementConfig {
  degreeLabel: string;
  auditCollegeLabel: string;
  majorStructureTitle: string;
  distributionPickerTitle: string;
  distributionPickerDescription: string;
  distributionCategories: readonly DistributionCategory[];
  distributionSummaryLabel: string;
  plannedDistributionLabel: string;
  priorCreditNote: string;
  languageRequired: boolean;
  languageHelperCopy: string;
}

export const COLLEGE_OPTIONS = [
  'Arts & Sciences',
  'Engineering',
  'CALS',
] as const satisfies readonly CollegeName[];

export const AS_DISTRIBUTION_CATEGORIES = [
  { code: 'ALC-AS', label: 'Arts, Literature, and Culture' },
  { code: 'BIO-AS', label: 'Biological Sciences' },
  { code: 'ETM-AS', label: 'Ethics and the Mind' },
  { code: 'GLC-AS', label: 'Global Citizenship' },
  { code: 'HST-AS', label: 'Historical Analysis' },
  { code: 'PHS-AS', label: 'Physical Sciences' },
  { code: 'SCD-AS', label: 'Social Difference' },
  { code: 'SSC-AS', label: 'Social Sciences' },
  { code: 'SDS-AS', label: 'Statistics and Data Science' },
  { code: 'SMR-AS', label: 'Symbolic and Mathematical Reasoning' },
] as const satisfies readonly DistributionCategory[];

export const ENGINEERING_DISTRIBUTION_CATEGORIES = [
  { code: 'ALC', label: 'Arts, Literature, and Culture' },
  { code: 'CA', label: 'Cultural Analysis' },
  { code: 'CE', label: 'Communications in Engineering' },
  { code: 'ETM', label: 'Ethics and the Mind' },
  { code: 'FL', label: 'Foreign Language' },
  { code: 'GLC', label: 'Global Citizenship' },
  { code: 'HA', label: 'Historical Analysis' },
  { code: 'HST', label: 'Historical Studies' },
  { code: 'KCM', label: 'Knowledge, Cognition, and Moral Reasoning' },
  { code: 'LA/LAD', label: 'Literature and the Arts' },
  { code: 'SBA', label: 'Social and Behavioral Analysis' },
  { code: 'SCD', label: 'Social Difference' },
  { code: 'SSC', label: 'Social Sciences' },
] as const satisfies readonly DistributionCategory[];

export const CALS_DISTRIBUTION_CATEGORIES = [
  { code: 'AFS-AG', label: 'Agriculture, Food Systems & Human Nutrition' },
  { code: 'BSC-AG', label: 'Biological Sciences' },
  { code: 'CA-AG', label: 'Cultural Analysis' },
  { code: 'D-AG', label: 'Human Diversity' },
  { code: 'DLG-AG', label: 'Data Literacy: General' },
  { code: 'DLS-AG', label: 'Data Literacy: Statistics' },
  { code: 'EEE-AG', label: 'E3 Learning Milestone' },
  { code: 'ETH-AG', label: 'Ethics' },
  { code: 'FL-AG', label: 'Foreign Language' },
  { code: 'HA-AG', label: 'Historical Analysis' },
  { code: 'LA-AG', label: 'Literature and the Arts' },
  { code: 'ORL-AG', label: 'Oral Expression' },
  { code: 'PSC-AG', label: 'Physical Sciences' },
  { code: 'SBA-AG', label: 'Social and Behavioral Analysis' },
  { code: 'SCH-AG', label: 'Sustainability Challenges' },
  { code: 'WRT-AG', label: 'Written Expression' },
] as const satisfies readonly DistributionCategory[];

export const DISTRIBUTION_LABELS = Object.fromEntries(
  [
    ...AS_DISTRIBUTION_CATEGORIES,
    ...ENGINEERING_DISTRIBUTION_CATEGORIES,
    ...CALS_DISTRIBUTION_CATEGORIES,
  ].map((category) => [category.code, category.label]),
) as Record<string, string>;

export const COLLEGE_REQUIREMENT_CONFIG: Record<CollegeName, CollegeRequirementConfig> = {
  'Arts & Sciences': {
    degreeLabel: 'Information Science BA',
    auditCollegeLabel: 'Arts & Sciences requirements',
    majorStructureTitle: 'Information Science BA Structure',
    distributionPickerTitle: 'Completed A&S distribution codes',
    distributionPickerDescription:
      'Pick any A&S codes you already have so the planner can favor new ones and avoid repeats.',
    distributionCategories: AS_DISTRIBUTION_CATEGORIES,
    distributionSummaryLabel: 'A&S distribution codes',
    plannedDistributionLabel: 'A&S distribution coverage',
    priorCreditNote:
      'Use only credits Cornell has already approved. The planner tracks the 120-credit checkpoint and the A&S-specific 100-credit residency milestone separately.',
    languageRequired: true,
    languageHelperCopy:
      'Arts & Sciences still treats language as a live college requirement, so the planner keeps the next course in sequence visible.',
  },
  Engineering: {
    degreeLabel: 'Information Science (Engineering view)',
    auditCollegeLabel: 'Engineering requirements',
    majorStructureTitle: 'Information Science Core Structure',
    distributionPickerTitle: 'Completed Engineering liberal studies tags',
    distributionPickerDescription:
      'Mark any liberal studies or engineering communication tags you already have so the planner can spread the nontechnical side more intelligently.',
    distributionCategories: ENGINEERING_DISTRIBUTION_CATEGORIES,
    distributionSummaryLabel: 'Engineering liberal studies tags',
    plannedDistributionLabel: 'Engineering liberal studies coverage',
    priorCreditNote:
      'Engineering uses school-level BS requirements on top of the shared Info Sci core. This planner keeps prior credit visible without treating it as an official engineering audit.',
    languageRequired: false,
    languageHelperCopy:
      'Engineering does not use language as a standing college requirement in this MVP, but SchedulerSync still tracks language history if you log it.',
  },
  CALS: {
    degreeLabel: 'Information Science BS',
    auditCollegeLabel: 'CALS requirements',
    majorStructureTitle: 'Information Science BS Structure',
    distributionPickerTitle: 'Completed CALS distribution codes',
    distributionPickerDescription:
      'Mark any CALS breadth, data literacy, expression, or milestone codes you already completed so the planner can show cleaner progress.',
    distributionCategories: CALS_DISTRIBUTION_CATEGORIES,
    distributionSummaryLabel: 'CALS distribution codes',
    plannedDistributionLabel: 'CALS breadth coverage',
    priorCreditNote:
      'CALS has its own college-wide credit and distribution framework, so prior credit is shown here as planner context rather than an official student-services audit.',
    languageRequired: false,
    languageHelperCopy:
      'CALS does not force a separate language sequence in this MVP, but any language work you log still stays visible to the planner.',
  },
};

export const IS_MAJOR_STRUCTURE = [
  'Five core INFO courses: INFO 1200 or INFO 1260, INFO 1300, INFO 2040/2850, INFO 2450, and INFO 2950 or INFO 2951.',
  'Programming plus one calculus course and one statistics course.',
  'One concentration plus three approved electives to finish the major.',
] as const;

function isLanguageCourse(courseCode: string | undefined) {
  if (!courseCode) {
    return false;
  }

  return /^(SPAN|FREN|GERM|ITAL|JAPAN|KOREA|ARAB|CHIN|PORT)\b/i.test(courseCode);
}

function isWritingCourse(courseTitle: string | undefined) {
  if (!courseTitle) {
    return false;
  }

  return /\bFWS\b/i.test(courseTitle);
}

export function mapDistributionCodesForCollege(
  courseDistributionCodes: readonly string[],
  college: CollegeName,
  courseCode?: string,
  courseTitle?: string,
): string[] {
  if (college === 'Arts & Sciences') {
    return [...courseDistributionCodes];
  }

  if (college === 'Engineering') {
    const mapped = new Set<string>();
    const engineeringMap: Record<string, string[]> = {
      'ALC-AS': ['ALC'],
      'ETM-AS': ['ETM'],
      'GLC-AS': ['GLC'],
      'HST-AS': ['HST'],
      'SCD-AS': ['SCD'],
      'SSC-AS': ['SSC'],
    };

    courseDistributionCodes.forEach((code) => {
      engineeringMap[code]?.forEach((mappedCode) => mapped.add(mappedCode));
    });

    if (isLanguageCourse(courseCode)) {
      mapped.add('FL');
    }
    if (isWritingCourse(courseTitle)) {
      mapped.add('CE');
    }

    return Array.from(mapped);
  }

  const mapped = new Set<string>();
  const calsMap: Record<string, string[]> = {
    'ALC-AS': ['LA-AG'],
    'BIO-AS': ['BSC-AG'],
    'ETM-AS': ['ETH-AG'],
    'GLC-AS': ['CA-AG'],
    'HST-AS': ['HA-AG'],
    'PHS-AS': ['PSC-AG'],
    'SCD-AS': ['D-AG'],
    'SSC-AS': ['SBA-AG'],
    'SDS-AS': ['DLS-AG'],
    'SMR-AS': ['DLG-AG'],
  };

  courseDistributionCodes.forEach((code) => {
    calsMap[code]?.forEach((mappedCode) => mapped.add(mappedCode));
  });

  if (isLanguageCourse(courseCode)) {
    mapped.add('FL-AG');
  }
  if (isWritingCourse(courseTitle)) {
    mapped.add('WRT-AG');
  }

  return Array.from(mapped);
}
