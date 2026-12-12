import { startTransition, useEffect, useRef, useState } from 'react';
import { planSchedule } from './api/planner';
import { importTranscriptFile } from './api/transcript';
import { DegreeAuditPanel } from './components/DegreeAuditPanel';
import { RecommendationCarousel } from './components/RecommendationCarousel';
import { ScheduleOptionCard } from './components/ScheduleOptionCard';
import { WeeklyTimetable } from './components/WeeklyTimetable';
import {
  stripLanguageCourseIds,
} from './constants/languages';
import { IS_CONCENTRATION_OPTIONS } from './constants/concentrationRequirements';
import {
  COLLEGE_OPTIONS,
  COLLEGE_REQUIREMENT_CONFIG,
  DISTRIBUTION_LABELS,
  IS_MAJOR_STRUCTURE,
  mapDistributionCodesForCollege,
} from './constants/requirements';
import {
  COURSE_LABELS,
  FALL_2026_ROSTER_COURSE_COUNT,
  FALL_2026_ROSTER_SOURCE_URL,
  getCourseFulfillmentLabels,
  getCourseUnlockLabels,
  getSearchableHistoryCourse,
  INFO_CORE_QUICK_ADD_BUTTONS,
  matchHistoryCourseFromText,
  normalizeCourseSearch,
  searchHistoryCourses,
} from './constants/courseCatalog';
import { PRIOR_CREDIT_OPTIONS } from './constants/priorCredits';
import type {
  ChatMessage,
  CollegeName,
  CourseHistoryEntry,
  PartnerProfile,
  PlannerWorkspaceState,
  PlanningMode,
  PlanningResponse,
  StudentProfile,
} from './types';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './utils/storage';
import {
  deriveCompletedCourseIds,
  getHistoryCreditChecks,
  inferRequirementSnapshot,
  normalizeCourseHistory,
} from './utils/historyRequirements';
import {
  parseTranscriptText,
  type ParsedTranscriptMatch,
} from './utils/transcriptImport';

const MAJORS = [
  'Information Science',
] as const;
const INFO_SCI_MAJOR = MAJORS[0];
const CLASS_YEARS = ['Rising Sophomore', 'Rising Junior'] as const;
const TERMS = ['Fall 2026', 'Spring 2027'] as const;
const LIVE_ROSTER_TERM = 'Fall 2026';

const PREFERENCE_OPTIONS = [
  { id: 'data', label: 'Data science momentum' },
  { id: 'finish_language', label: 'Finish language' },
  { id: 'second_fws', label: 'Room for second FWS' },
  { id: 'project', label: 'Project-heavy classes' },
  { id: 'lighter_load', label: 'Lighter workload' },
  { id: 'avoid_mornings', label: 'No early mornings' },
  { id: 'no_friday', label: 'No Friday classes' },
  { id: 'compact', label: 'Compact week' },
] as const;

const GRADE_OPTIONS = [
  'A+',
  'A',
  'A-',
  'B+',
  'B',
  'B-',
  'C+',
  'C',
  'C-',
  'D+',
  'D',
  'D-',
  'F',
] as const;

const DEFAULT_PROMPT = '';
const RETIRED_SCHEDULE_OPTION_IDS = new Set(['popular-eas1540']);
const RETIRED_SCHEDULE_OPTION_TITLES = new Set(['eas 1540 fit']);

type WorkspaceView = 'planner' | 'student' | 'advisor';
type CollaborativePerson = 'partner1' | 'partner2';

const VIEW_OPTIONS: ReadonlyArray<{
  id: WorkspaceView;
  label: string;
  eyebrow: string;
  description: string;
}> = [
  {
    id: 'planner',
    label: 'Planner Workspace',
    eyebrow: 'Step 1',
    description: 'Log your history, set priorities, and generate a schedule.',
  },
  {
    id: 'student',
    label: 'Student Perspective',
    eyebrow: 'Step 2',
    description: 'See the schedule, compare options, and browse recommended classes.',
  },
  {
    id: 'advisor',
    label: 'Advisor View',
    eyebrow: 'Step 3',
    description: 'Inspect the degree structure, progress tracker, and profile snapshot.',
  },
] as const;

interface TranscriptPreviewState {
  filename: string;
  extractionMethod: string;
  extractedText: string;
  matches: ParsedTranscriptMatch[];
  unmatchedLines: string[];
}

const DEFAULT_PROFILE: StudentProfile = {
  college: 'Arts & Sciences',
  major: 'Information Science',
  concentration: '',
  classYear: '',
  term: '',
  maxCredits: 15,
  languageCode: '',
  courseHistory: [],
  completedCourseIds: [],
  completedDistributionCodes: [],
  popularCourseIds: [],
  preferenceTags: [],
  priorCreditIds: [],
  otherApprovedCredits: 0,
  fwsCompleted: 0,
  peCoursesCompleted: 0,
};

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    role: 'assistant',
    content:
      'Start by logging the Cornell classes you have already taken. If you already have approved AP, transfer, varsity, or marching-band credit, add that too so I can calibrate a cleaner requirement picture before drafting schedules.',
  },
];

const DEFAULT_PARTNER_PROFILE: PartnerProfile = {
  id: 'maya',
  name: 'Partner 2',
  major: INFO_SCI_MAJOR,
  courseHistory: [],
  completedCourseIds: [],
  completedDistributionCodes: [],
  fwsCompleted: 0,
  peCoursesCompleted: 0,
  languageCode: '',
  preferenceTags: ['project', 'compact', 'no_friday'],
  lunchWindow: '12:00-13:00',
  collaborationGoals: ['shared class', 'shared lunch', 'same rhythm'],
};

function buildSampleHistoryEntry(
  id: string,
  courseId: string,
  fallbackLabel: string,
  grade = '',
): CourseHistoryEntry {
  return {
    id,
    courseId,
    label: COURSE_LABELS[courseId] ?? fallbackLabel,
    grade,
  };
}

const SAMPLE_COURSE_HISTORY: CourseHistoryEntry[] = [
  buildSampleHistoryEntry(
    'sample-info-1300',
    'INFO1300',
    'INFO 1300 Introductory Design and Programming for the Web',
    'A-',
  ),
  buildSampleHistoryEntry(
    'sample-info-2450',
    'INFO2450',
    'INFO 2450 Communication and Technology',
    'B+',
  ),
  buildSampleHistoryEntry(
    'sample-engl-1167',
    'ENGL1167',
    'ENGL 1167 FWS: Writing Data, Culture, and Technology',
    'A',
  ),
  buildSampleHistoryEntry('sample-span-1210', 'SPAN1210', 'SPAN 1210 Elementary Spanish I', 'B+'),
  buildSampleHistoryEntry('sample-span-1220', 'SPAN1220', 'SPAN 1220 Elementary Spanish II', 'A-'),
  buildSampleHistoryEntry('sample-pe-1100', 'PE1100', 'PE 1100 Beginning Swimming'),
  buildSampleHistoryEntry('sample-pe-1261', 'PE1261', 'PE 1261 Fitness and Conditioning'),
];

const COLLABORATIVE_SAMPLE_PARTNER_HISTORY: CourseHistoryEntry[] = [
  buildSampleHistoryEntry(
    'partner-info-1200',
    'INFO1200',
    'INFO 1200 Information Ethics, Law, and Policy',
    'A-',
  ),
  buildSampleHistoryEntry(
    'partner-info-1300',
    'INFO1300',
    'INFO 1300 Introductory Design and Programming for the Web',
    'B+',
  ),
  buildSampleHistoryEntry(
    'partner-info-2850',
    'INFO2850',
    'INFO 2850 Networks',
    'A-',
  ),
  buildSampleHistoryEntry(
    'partner-engl-1167',
    'ENGL1167',
    'ENGL 1167 FWS: Writing Data, Culture, and Technology',
    'A',
  ),
  buildSampleHistoryEntry('partner-span-1210', 'SPAN1210', 'SPAN 1210 Elementary Spanish I', 'A-'),
  buildSampleHistoryEntry('partner-math-1110', 'MATH1110', 'MATH 1110 Calculus I', 'B'),
  buildSampleHistoryEntry('partner-pe-1609', 'PE1609', 'PE 1609 Outdoor Yoga'),
];

const SAMPLE_PROFILE: StudentProfile = {
  college: 'Arts & Sciences',
  major: 'Information Science',
  concentration: 'Data Science',
  classYear: 'Rising Sophomore',
  term: 'Fall 2026',
  maxCredits: 15,
  languageCode: '',
  courseHistory: SAMPLE_COURSE_HISTORY,
  completedCourseIds: deriveCompletedCourseIds(SAMPLE_COURSE_HISTORY),
  completedDistributionCodes: ['ALC-AS', 'SCD-AS', 'SSC-AS'],
  popularCourseIds: [],
  preferenceTags: ['data', 'finish_language', 'compact'],
  priorCreditIds: [],
  otherApprovedCredits: 0,
  fwsCompleted: 0,
  peCoursesCompleted: 0,
};

const SAMPLE_MESSAGES: ChatMessage[] = [
  ...INITIAL_MESSAGES,
  {
    role: 'assistant',
    content:
      'Loaded a sample Cornell rising sophomore profile for testing. You can edit any field before generating a schedule.',
  },
];

const COLLABORATIVE_SAMPLE_PARTNER: PartnerProfile = {
  ...DEFAULT_PARTNER_PROFILE,
  name: 'Avery',
  major: INFO_SCI_MAJOR,
  courseHistory: COLLABORATIVE_SAMPLE_PARTNER_HISTORY,
  completedCourseIds: deriveCompletedCourseIds(COLLABORATIVE_SAMPLE_PARTNER_HISTORY),
  completedDistributionCodes: ['ALC-AS', 'GLC-AS', 'SSC-AS'],
  languageCode: '',
};

const COLLABORATIVE_SAMPLE_MESSAGES: ChatMessage[] = [
  ...INITIAL_MESSAGES,
  {
    role: 'assistant',
    content:
      'Loaded a sample collaborative Information Science planning profile for testing. You can edit either student context before generating a schedule.',
  },
];

function mergeProfile(storedProfile: Partial<StudentProfile> | undefined): StudentProfile {
  const college = COLLEGE_OPTIONS.includes(storedProfile?.college as CollegeName)
    ? (storedProfile?.college as CollegeName)
    : DEFAULT_PROFILE.college;
  const validDistributionCodes = new Set(
    COLLEGE_REQUIREMENT_CONFIG[college].distributionCategories.map((category) => category.code),
  );
  const courseHistory = normalizeCourseHistory(
    storedProfile?.courseHistory ?? DEFAULT_PROFILE.courseHistory,
  );
  return {
    ...DEFAULT_PROFILE,
    ...storedProfile,
    college,
    major: MAJORS.includes(storedProfile?.major as (typeof MAJORS)[number])
      ? (storedProfile?.major as (typeof MAJORS)[number])
      : DEFAULT_PROFILE.major,
    concentration: IS_CONCENTRATION_OPTIONS.includes(
      storedProfile?.concentration as (typeof IS_CONCENTRATION_OPTIONS)[number],
    )
      ? (storedProfile?.concentration as (typeof IS_CONCENTRATION_OPTIONS)[number])
      : DEFAULT_PROFILE.concentration,
    courseHistory,
    completedCourseIds:
      courseHistory.length > 0
        ? Array.from(
            new Set(courseHistory.flatMap((entry) => (entry.courseId ? [entry.courseId] : []))),
          )
        : storedProfile?.completedCourseIds ?? DEFAULT_PROFILE.completedCourseIds,
    completedDistributionCodes: (
      storedProfile?.completedDistributionCodes ?? DEFAULT_PROFILE.completedDistributionCodes
    ).filter((code) => validDistributionCodes.has(code)),
    popularCourseIds: DEFAULT_PROFILE.popularCourseIds,
    preferenceTags: storedProfile?.preferenceTags ?? DEFAULT_PROFILE.preferenceTags,
    priorCreditIds: storedProfile?.priorCreditIds ?? DEFAULT_PROFILE.priorCreditIds,
    otherApprovedCredits:
      storedProfile?.otherApprovedCredits ?? DEFAULT_PROFILE.otherApprovedCredits,
  };
}

function resolvePartner(partner: PartnerProfile | null | undefined): PartnerProfile | null {
  const fallbackPartner = DEFAULT_PARTNER_PROFILE;
  const normalizedName = partner?.name?.trim() ?? '';
  const courseHistory = normalizeCourseHistory(partner?.courseHistory ?? fallbackPartner.courseHistory);

  return {
    ...fallbackPartner,
    ...partner,
    courseHistory,
    completedCourseIds:
      courseHistory.length > 0
        ? deriveCompletedCourseIds(courseHistory)
        : partner?.completedCourseIds ?? fallbackPartner.completedCourseIds,
    completedDistributionCodes:
      partner?.completedDistributionCodes ?? fallbackPartner.completedDistributionCodes,
    name: normalizedName || fallbackPartner.name,
    major: INFO_SCI_MAJOR,
  };
}

function buildWorkspaceState(
  mode: PlanningMode,
  profile: StudentProfile,
  partnerProfile: PartnerProfile | null,
  filledCourseIds: string[],
  messages: ChatMessage[],
  latestPlan: PlanningResponse | null,
  lastPrompt: string,
  lastSubmittedPrompt: string | null,
  selectedOptionId: string | null,
): PlannerWorkspaceState {
  return {
    mode,
    profile,
    partnerProfile,
    filledCourseIds,
    messages,
    latestPlan,
    lastPrompt,
    lastSubmittedPrompt,
    selectedOptionId,
  };
}

function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return count === 1 ? singular : plural;
}

function formatTermLabel(term: string) {
  if (!term) {
    return term;
  }

  return term === LIVE_ROSTER_TERM ? term : `${term} (hypothetical)`;
}

function getWorkspaceViewFromHash(hash: string): WorkspaceView {
  const normalized = hash.replace('#', '').trim().toLowerCase();
  if (normalized === 'student' || normalized === 'advisor') {
    return normalized;
  }
  if (normalized === 'agent') {
    return 'advisor';
  }
  return 'planner';
}

function readInitialWorkspaceView(): WorkspaceView {
  if (typeof window === 'undefined') {
    return 'planner';
  }
  return getWorkspaceViewFromHash(window.location.hash);
}

function isRetiredScheduleOption(option: { id: string; title: string }) {
  return (
    RETIRED_SCHEDULE_OPTION_IDS.has(option.id) ||
    RETIRED_SCHEDULE_OPTION_TITLES.has(option.title.trim().toLowerCase())
  );
}

function sanitizePlanningResponse(response: PlanningResponse | null): PlanningResponse | null {
  if (!response) {
    return null;
  }

  const scheduleOptions = response.scheduleOptions.filter((option) => !isRetiredScheduleOption(option));
  const selectedOptionId = scheduleOptions.some((option) => option.id === response.selectedOptionId)
    ? response.selectedOptionId
    : scheduleOptions[0]?.id ?? null;
  const summaryBullets = response.summaryBullets.filter(
    (bullet) => !bullet.toLowerCase().includes('eas 1540 fit'),
  );

  return {
    ...response,
    scheduleOptions,
    selectedOptionId: selectedOptionId ?? response.selectedOptionId,
    summaryBullets,
  };
}

function sanitizeSelectedOptionId(
  selectedOptionId: string | null,
  plan: PlanningResponse | null,
): string | null {
  if (!plan?.scheduleOptions.length) {
    return null;
  }

  if (selectedOptionId && plan.scheduleOptions.some((option) => option.id === selectedOptionId)) {
    return selectedOptionId;
  }

  if (plan.scheduleOptions.some((option) => option.id === plan.selectedOptionId)) {
    return plan.selectedOptionId;
  }

  return plan.scheduleOptions[0].id;
}

function App() {
  const storedState = loadWorkspaceState();
  const storedPlan = sanitizePlanningResponse(storedState?.latestPlan ?? null);
  const [mode, setMode] = useState<PlanningMode>(storedState?.mode ?? 'solo');
  const [profile, setProfile] = useState<StudentProfile>(mergeProfile(storedState?.profile));
  const [partnerProfile, setPartnerProfile] = useState<PartnerProfile | null>(
    resolvePartner(storedState?.partnerProfile),
  );
  const [filledCourseIds, setFilledCourseIds] = useState<string[]>(storedState?.filledCourseIds ?? []);
  const [messages, setMessages] = useState<ChatMessage[]>(
    storedState?.messages?.length ? storedState.messages : INITIAL_MESSAGES,
  );
  const [prompt, setPrompt] = useState(storedState?.lastPrompt ?? DEFAULT_PROMPT);
  const [lastSubmittedPrompt, setLastSubmittedPrompt] = useState<string | null>(
    storedState?.lastSubmittedPrompt ?? null,
  );
  const [plan, setPlan] = useState<PlanningResponse | null>(storedPlan);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(
    sanitizeSelectedOptionId(
      storedState?.selectedOptionId ?? storedPlan?.selectedOptionId ?? null,
      storedPlan,
    ),
  );
  const [activeView, setActiveView] = useState<WorkspaceView>(readInitialWorkspaceView);
  const [activeCollaborativePerson, setActiveCollaborativePerson] =
    useState<CollaborativePerson>('partner1');
  const [selectedTranscriptFile, setSelectedTranscriptFile] = useState<File | null>(null);
  const [isTranscriptImporting, setIsTranscriptImporting] = useState(false);
  const [transcriptPreview, setTranscriptPreview] = useState<TranscriptPreviewState | null>(null);
  const [bulkHistoryText, setBulkHistoryText] = useState('');
  const [historyNotice, setHistoryNotice] = useState<string | null>(null);
  const [historyDraftCourseId, setHistoryDraftCourseId] = useState('');
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyDraftGrade, setHistoryDraftGrade] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    saveWorkspaceState(
      buildWorkspaceState(
        mode,
        profile,
        partnerProfile,
        filledCourseIds,
        messages,
        plan,
        prompt,
        lastSubmittedPrompt,
        selectedOptionId,
      ),
    );
  }, [
    filledCourseIds,
    lastSubmittedPrompt,
    messages,
    mode,
    partnerProfile,
    plan,
    profile,
    prompt,
    selectedOptionId,
  ]);

  useEffect(() => {
    const thread = threadRef.current;
    if (thread) {
      thread.scrollTop = thread.scrollHeight;
    }
  }, [messages, isLoading]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const handleHashChange = () => {
      setActiveView(getWorkspaceViewFromHash(window.location.hash));
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const nextHash = `#${activeView}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}${nextHash}`,
      );
    }
  }, [activeView]);

  const selectedOption =
    plan?.scheduleOptions.find((option) => option.id === selectedOptionId) ??
    plan?.scheduleOptions[0] ??
    null;

  const collegeConfig = COLLEGE_REQUIREMENT_CONFIG[profile.college];
  const collaborativePartner = resolvePartner(partnerProfile);
  const isEditingPartner2 = mode === 'collaborative' && activeCollaborativePerson === 'partner2';
  const activeHistoryOwnerLabel =
    mode === 'collaborative' ? (isEditingPartner2 ? 'Partner 2' : 'Partner 1') : 'Student';
  const activeHistoryOwnerPossessive =
    mode === 'collaborative' ? `${activeHistoryOwnerLabel}'s` : 'your';
  const activeCourseHistory = isEditingPartner2
    ? collaborativePartner?.courseHistory ?? []
    : profile.courseHistory;
  const activeHistoryLanguageCode = isEditingPartner2
    ? collaborativePartner?.languageCode ?? ''
    : profile.languageCode;
  const activeCompletedDistributionCodes = isEditingPartner2
    ? collaborativePartner?.completedDistributionCodes ?? []
    : profile.completedDistributionCodes;
  const activeManualFwsCompleted = isEditingPartner2
    ? collaborativePartner?.fwsCompleted ?? 0
    : profile.fwsCompleted;
  const activeManualPeCoursesCompleted = isEditingPartner2
    ? collaborativePartner?.peCoursesCompleted ?? 0
    : profile.peCoursesCompleted;
  const primaryRequirementInference = inferRequirementSnapshot(
    profile.courseHistory,
    profile.languageCode,
  );
  const activeRequirementInference = inferRequirementSnapshot(
    activeCourseHistory,
    activeHistoryLanguageCode,
  );
  const activeDistributionCategories = collegeConfig.distributionCategories;
  const activePreferenceLabels =
    plan?.detectedPreferences.length
      ? plan.detectedPreferences
      : PREFERENCE_OPTIONS.filter((option) => profile.preferenceTags.includes(option.id)).map(
          (option) => option.label,
        );
  const completedCourseLabels = stripLanguageCourseIds(
    primaryRequirementInference.completedCourseIds,
  ).map(
    (courseId) => COURSE_LABELS[courseId] ?? courseId,
  );
  const completedLanguageCourseLabels = primaryRequirementInference.completedLanguageCourseLabels;
  const activeCompletedLanguageCourseLabels =
    activeRequirementInference.completedLanguageCourseLabels;
  const currentLanguageName = primaryRequirementInference.languageName;
  const activeCurrentLanguageName = activeRequirementInference.languageName;
  const nextLanguageCourse = primaryRequirementInference.nextLanguageCourse;
  const activeNextLanguageCourse = activeRequirementInference.nextLanguageCourse;
  const languageRequirementComplete = primaryRequirementInference.languageRequirementComplete;
  const activeLanguageRequirementComplete =
    activeRequirementInference.languageRequirementComplete;
  const completedDistributionCodes = profile.completedDistributionCodes;
  const activeCompletedDistributionLabels = activeCompletedDistributionCodes.map(
    (code) => `${code} ${DISTRIBUTION_LABELS[code] ?? ''}`.trim(),
  );
  const selectedPriorCreditOptions = PRIOR_CREDIT_OPTIONS.filter((option) =>
    profile.priorCreditIds.includes(option.id),
  );
  const selectedPriorCreditLabels = selectedPriorCreditOptions.map((option) => option.label);
  const priorCreditFwsOffset = selectedPriorCreditOptions.reduce(
    (sum, option) => sum + option.fwsOffset,
    0,
  );
  const priorCreditPeOffset = selectedPriorCreditOptions.reduce(
    (sum, option) => sum + option.peOffset,
    0,
  );
  const selectedPriorCreditUnits = selectedPriorCreditOptions.reduce(
    (sum, option) => sum + option.credits,
    0,
  );
  const totalApprovedCredits = selectedPriorCreditUnits + profile.otherApprovedCredits;
  const primaryGradedCourseCount = profile.courseHistory.filter((entry) => entry.grade).length;
  const primaryNormalizedCourseHistoryEntries = normalizeCourseHistory(profile.courseHistory);
  const gradedCourseCount = activeCourseHistory.filter((entry) => entry.grade).length;
  const normalizedCourseHistoryEntries = normalizeCourseHistory(activeCourseHistory);
  const selectedHistorySearchEntry = historyDraftCourseId
    ? getSearchableHistoryCourse(historyDraftCourseId)
    : null;
  const historyMatches = searchHistoryCourses(historyQuery, 10);
  const resolvedHistoryCourse =
    selectedHistorySearchEntry ??
    matchHistoryCourseFromText(historyQuery.trim()) ??
    (historyMatches.length === 1 ? historyMatches[0] : null);
  const resolvedHistoryFulfillmentLabels = resolvedHistoryCourse?.courseId
    ? getCourseFulfillmentLabels(resolvedHistoryCourse.courseId)
    : [];
  const resolvedHistoryUnlockLabels = resolvedHistoryCourse?.courseId
    ? getCourseUnlockLabels(resolvedHistoryCourse.courseId)
    : [];
  const resolvedHistoryCreditChecks = getHistoryCreditChecks({
    courseId: resolvedHistoryCourse?.courseId ?? null,
    label: resolvedHistoryCourse?.label ?? historyQuery.trim(),
  });
  const historyRequirementHighlights = activeRequirementInference.historyRequirementHighlights;
  const historyNextStepLabels = activeRequirementInference.historyNextStepLabels;
  const loggedHistoryCourseIds = new Set(
    activeCourseHistory.flatMap((entry) => (entry.courseId ? [entry.courseId] : [])),
  );
  const loggedHistoryLabels = new Set(
    activeCourseHistory.map((entry) => normalizeCourseSearch(entry.label)),
  );
  const selectedDistributionCodes = new Set(activeCompletedDistributionCodes);
  const plannedDistributionCodes = Array.from(
    new Set(
      selectedOption?.courses.flatMap((course) =>
        mapDistributionCodesForCollege(
          course.distributionCodes ?? [],
          profile.college,
          course.code,
          course.title,
        ),
      ) ?? [],
    ),
  );
  const plannedNewDistributionCodes = plannedDistributionCodes.filter(
    (code) => !selectedDistributionCodes.has(code),
  );
  const plannedNewDistributionLabels = plannedNewDistributionCodes.map(
    (code) => `${code} ${DISTRIBUTION_LABELS[code] ?? ''}`.trim(),
  );
  const inferredFwsCompleted = primaryRequirementInference.fwsCompleted;
  const inferredPeCoursesCompleted = primaryRequirementInference.peCoursesCompleted;
  const activeInferredFwsCompleted = activeRequirementInference.fwsCompleted;
  const activeInferredPeCoursesCompleted = activeRequirementInference.peCoursesCompleted;
  const effectiveFwsCompleted = Math.min(
    2,
    Math.max(profile.fwsCompleted, inferredFwsCompleted) + priorCreditFwsOffset,
  );
  const effectivePeCoursesCompleted = Math.min(
    2,
    Math.max(profile.peCoursesCompleted, inferredPeCoursesCompleted) + priorCreditPeOffset,
  );
  const activePriorCreditFwsOffset = isEditingPartner2 ? 0 : priorCreditFwsOffset;
  const activePriorCreditPeOffset = isEditingPartner2 ? 0 : priorCreditPeOffset;
  const activeEffectiveFwsCompleted = isEditingPartner2
    ? Math.min(
        2,
        Math.max(activeManualFwsCompleted, activeInferredFwsCompleted) + activePriorCreditFwsOffset,
      )
    : effectiveFwsCompleted;
  const activeEffectivePeCoursesCompleted = isEditingPartner2
    ? Math.min(
        2,
        Math.max(activeManualPeCoursesCompleted, activeInferredPeCoursesCompleted) +
          activePriorCreditPeOffset,
      )
    : effectivePeCoursesCompleted;
  const summaryMajorLabel = profile.major ? collegeConfig.degreeLabel : 'Major not selected yet';
  const summaryClassYearLabel = profile.classYear || 'Class year not selected yet';
  const summaryTermLabel = profile.term
    ? formatTermLabel(profile.term)
    : 'Choose a term to generate a schedule';
  const summaryConcentrationLabel = profile.concentration
    ? `(${profile.concentration})`
    : '(Concentration optional)';
  const languageStatusLabel = currentLanguageName
    ? languageRequirementComplete
      ? `${currentLanguageName} (complete)`
      : nextLanguageCourse
        ? `${currentLanguageName} (next: ${nextLanguageCourse.code})`
        : `${currentLanguageName} (in progress)`
    : 'Not inferred yet';
  const activeLanguageStatusLabel = activeCurrentLanguageName
    ? activeLanguageRequirementComplete
      ? `${activeCurrentLanguageName} (complete)`
      : activeNextLanguageCourse
        ? `${activeCurrentLanguageName} (next: ${activeNextLanguageCourse.code})`
        : `${activeCurrentLanguageName} (in progress)`
    : 'Not inferred yet';
  const activeLanguageProgressLabel = collegeConfig.languageRequired
    ? `Language: ${activeLanguageStatusLabel}`
    : activeCurrentLanguageName
      ? `Language sequence tracked: ${activeLanguageStatusLabel}`
      : 'Language sequence: optional and not inferred yet';
  const inlineLanguageSummaryLabel = collegeConfig.languageRequired
    ? `Language ${languageStatusLabel}`
    : currentLanguageName
      ? `Optional language ${languageStatusLabel}`
      : 'Optional language tracking not inferred yet';
  const generatedPlannerRequest = [
    `Generate the strongest ${profile.term || 'upcoming'} schedule for a ${
      profile.classYear || 'Cornell'
    } ${profile.college} ${profile.major || 'student'}.`,
    profile.concentration
      ? `Keep ${profile.concentration.toLowerCase()} concentration momentum in mind.`
      : 'Keep the schedule balanced across remaining requirements and major progress.',
    `Stay at or below ${profile.maxCredits} credits and use the completed history, approved prior credit, and completed distribution codes already in the profile.`,
    activePreferenceLabels.length
      ? `Priorities selected: ${activePreferenceLabels.join(', ')}.`
      : 'Use the currently selected priorities and also test a popular Cornell elective if it fits cleanly.',
    mode === 'collaborative' && collaborativePartner
      ? `Also account for collaborative planning with ${collaborativePartner.name}, another Information Science major.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
  const viewStatusLabels: Record<WorkspaceView, string> = {
    planner: activeCourseHistory.length
      ? `${mode === 'collaborative' ? `${activeHistoryOwnerLabel}: ` : ''}${
          activeCourseHistory.length
        } previous ${pluralize(activeCourseHistory.length, 'class', 'classes')} logged`
      : mode === 'collaborative'
        ? `${activeHistoryOwnerLabel}: start here`
        : 'Start here',
    student: selectedOption
      ? `${selectedOption.courses.length} ${pluralize(
          selectedOption.courses.length,
          'course',
        )} drafted`
      : 'Waiting for a schedule',
    advisor: plan ? 'Audit snapshot ready' : 'Waiting for planner output',
  };

  function updateProfile(nextProfile: Partial<StudentProfile>) {
    setProfile((current) => ({
      ...current,
      ...nextProfile,
    }));
  }

  function updatePartner(nextPartner: Partial<PartnerProfile>) {
    setPartnerProfile((current) => ({
      ...(resolvePartner(current) ?? DEFAULT_PARTNER_PROFILE),
      ...nextPartner,
      major: INFO_SCI_MAJOR,
    }));
  }

  function buildHistoryEntryId(prefix = 'history') {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function mutateActiveCourseHistory(
    updater: (currentHistory: CourseHistoryEntry[]) => CourseHistoryEntry[],
  ) {
    if (isEditingPartner2) {
      setPartnerProfile((current) => {
        const resolvedPartner = resolvePartner(current) ?? DEFAULT_PARTNER_PROFILE;
        const nextHistory = normalizeCourseHistory(updater(resolvedPartner.courseHistory));
        return {
          ...resolvedPartner,
          courseHistory: nextHistory,
          completedCourseIds: deriveCompletedCourseIds(nextHistory),
        };
      });
      return;
    }

    setProfile((current) => {
      const nextHistory = normalizeCourseHistory(updater(current.courseHistory));
      return {
        ...current,
        courseHistory: nextHistory,
        completedCourseIds: deriveCompletedCourseIds(nextHistory),
      };
    });
  }

  function updateActiveCourseHistory(nextHistory: CourseHistoryEntry[]) {
    mutateActiveCourseHistory(() => nextHistory);
  }

  function updateActiveDistributionCodes(nextCodes: string[]) {
    const uniqueCodes = Array.from(new Set(nextCodes));

    if (isEditingPartner2) {
      updatePartner({
        completedDistributionCodes: uniqueCodes,
      });
      return;
    }

    setProfile((current) => ({
      ...current,
      completedDistributionCodes: uniqueCodes,
    }));
  }

  function updateActiveRequirementCount(kind: 'fwsCompleted' | 'peCoursesCompleted', count: number) {
    const nextCount = Math.max(0, Math.min(2, count));
    const nextValue =
      kind === 'fwsCompleted' ? { fwsCompleted: nextCount } : { peCoursesCompleted: nextCount };

    if (isEditingPartner2) {
      updatePartner(nextValue);
      return;
    }

    updateProfile(nextValue);
  }

  function handleCollegeChange(nextCollege: CollegeName) {
    updateProfile({
      college: nextCollege,
      completedDistributionCodes: [],
    });
    setPartnerProfile((current) =>
      current
        ? {
            ...current,
            completedDistributionCodes: [],
          }
        : current,
    );
    setPlan(null);
    setSelectedOptionId(null);
    setFilledCourseIds([]);
    setLastSubmittedPrompt(null);
    setActiveView('planner');
    setTranscriptPreview(null);
    setSelectedTranscriptFile(null);
    setBulkHistoryText('');
    setHistoryNotice(null);
  }

  function appendCourseHistoryEntry(
    label: string,
    courseId: string | null,
    grade: string,
    duplicateMessage = 'That class is already in your previous-course list. You can adjust its grade below.',
  ) {
    const scopedDuplicateMessage =
      duplicateMessage === 'That class is already in your previous-course list. You can adjust its grade below.'
        ? `That class is already in ${
            mode === 'collaborative'
              ? `${activeHistoryOwnerLabel.toLowerCase()}'s`
              : 'your'
          } previous-course list. You can adjust its grade below.`
        : duplicateMessage;
    const duplicateEntry = activeCourseHistory.some((entry) =>
      courseId
        ? entry.courseId === courseId
        : normalizeCourseSearch(entry.label) === normalizeCourseSearch(label),
    );
    if (duplicateEntry) {
      setErrorMessage(scopedDuplicateMessage);
      return false;
    }

    const nextHistoryEntry: CourseHistoryEntry = {
      id: buildHistoryEntryId(),
      courseId,
      label,
      grade,
    };

    updateActiveCourseHistory([...activeCourseHistory, nextHistoryEntry]);
    setHistoryDraftCourseId('');
    setHistoryQuery('');
    setHistoryDraftGrade('');
    setHistoryNotice(null);
    setErrorMessage(null);
    return true;
  }

  function addMultipleCourseHistoryEntries(
    entries: Array<Pick<CourseHistoryEntry, 'label' | 'courseId' | 'grade'>>,
    sourceLabel: string,
  ) {
    const filteredEntries = entries.filter((entry) => entry.label.trim());
    if (!filteredEntries.length) {
      setErrorMessage(`No recognizable classes were found in that ${sourceLabel}.`);
      return;
    }

    let addedCount = 0;
    let skippedCount = 0;

    mutateActiveCourseHistory((currentHistory) => {
      const seenCourseIds = new Set(
        currentHistory.flatMap((entry) => (entry.courseId ? [entry.courseId] : [])),
      );
      const seenLabels = new Set(
        currentHistory.map((entry) => normalizeCourseSearch(entry.label)),
      );
      const nextHistory = [...currentHistory];

      filteredEntries.forEach((entry) => {
        const normalizedLabel = normalizeCourseSearch(entry.label);
        const isDuplicate =
          (entry.courseId && seenCourseIds.has(entry.courseId)) || seenLabels.has(normalizedLabel);

        if (isDuplicate) {
          skippedCount += 1;
          return;
        }

        nextHistory.push({
          id: buildHistoryEntryId('bulk'),
          courseId: entry.courseId,
          label: entry.label,
          grade: entry.grade,
        });
        if (entry.courseId) {
          seenCourseIds.add(entry.courseId);
        }
        seenLabels.add(normalizedLabel);
        addedCount += 1;
      });

      return nextHistory;
    });

    setErrorMessage(null);
    setHistoryNotice(
      addedCount
        ? `Added ${addedCount} ${pluralize(addedCount, 'class', 'classes')} from ${sourceLabel}${
            skippedCount ? `. Skipped ${skippedCount} duplicate ${pluralize(skippedCount, 'entry', 'entries')}.` : '.'
          }`
        : `No new classes were added from ${sourceLabel}. Everything there already matched your current history.`,
    );
  }

  function addCourseHistoryEntry() {
    const typedLabel = historyQuery.trim();
    const selectedKnownCourse = selectedHistorySearchEntry ?? resolvedHistoryCourse;
    const label = selectedKnownCourse ? selectedKnownCourse.label : typedLabel;
    const courseId = selectedKnownCourse ? selectedKnownCourse.courseId : null;

    if (!typedLabel) {
      setErrorMessage('Type a previous class before adding it to your history.');
      return;
    }

    appendCourseHistoryEntry(label, courseId, historyDraftGrade);
  }

  function toggleQuickAddHistoryCourse(searchEntryId: string) {
    const quickAddCourse = getSearchableHistoryCourse(searchEntryId);
    if (!quickAddCourse) {
      return;
    }

    const existingEntry = activeCourseHistory.find(
      (entry) => normalizeCourseSearch(entry.label) === normalizeCourseSearch(quickAddCourse.label),
    );

    if (existingEntry) {
      removeCourseHistoryEntry(existingEntry.id);
      setHistoryNotice(null);
      setErrorMessage(null);
      return;
    }

    appendCourseHistoryEntry(
      quickAddCourse.label,
      quickAddCourse.courseId,
      '',
      'An equivalent Info Science core course is already logged in your history.',
    );
  }

  function removeCourseHistoryEntry(entryId: string) {
    updateActiveCourseHistory(activeCourseHistory.filter((entry) => entry.id !== entryId));
    setHistoryNotice(null);
  }

  function togglePreference(tagId: string) {
    setProfile((current) => ({
      ...current,
      preferenceTags: current.preferenceTags.includes(tagId)
        ? current.preferenceTags.filter((entry) => entry !== tagId)
        : [...current.preferenceTags, tagId],
    }));
  }

  function toggleDistributionCode(code: string) {
    updateActiveDistributionCodes(
      activeCompletedDistributionCodes.includes(code)
        ? activeCompletedDistributionCodes.filter((entry) => entry !== code)
        : [...activeCompletedDistributionCodes, code],
    );
  }

  function togglePriorCredit(optionId: string) {
    setProfile((current) => ({
      ...current,
      priorCreditIds: current.priorCreditIds.includes(optionId)
        ? current.priorCreditIds.filter((entry) => entry !== optionId)
        : [...current.priorCreditIds, optionId],
    }));
  }

  async function handleImportTranscript() {
    if (!selectedTranscriptFile) {
      setErrorMessage('Choose a transcript screenshot or PDF before importing it.');
      return;
    }

    setIsTranscriptImporting(true);
    setHistoryNotice(null);

    try {
      const importedTranscript = await importTranscriptFile(selectedTranscriptFile);
      const parsedTranscript = parseTranscriptText(
        importedTranscript.extractedText,
        importedTranscript.filename,
      );

      setTranscriptPreview({
        filename: importedTranscript.filename,
        extractionMethod: importedTranscript.extractionMethod,
        extractedText: importedTranscript.extractedText,
        matches: parsedTranscript.matches,
        unmatchedLines: parsedTranscript.unmatchedLines,
      });
      setErrorMessage(null);
      setHistoryNotice(
        parsedTranscript.matches.length
          ? `Imported ${parsedTranscript.matches.length} matched ${pluralize(
              parsedTranscript.matches.length,
              'class',
              'classes',
            )} from ${importedTranscript.filename}. Review them below, then add them to your history.`
          : `Transcript text was extracted from ${importedTranscript.filename}, but SchedulerSync did not confidently match any Cornell classes yet.`,
      );
    } catch (error) {
      const messageText =
        error instanceof Error
          ? error.message
          : 'SchedulerSync could not import that transcript right now.';
      setErrorMessage(messageText);
      setTranscriptPreview(null);
    } finally {
      setIsTranscriptImporting(false);
    }
  }

  function handleAddImportedTranscriptMatches() {
    if (!transcriptPreview?.matches.length) {
      setErrorMessage('Import a transcript with recognized classes before adding it.');
      return;
    }

    addMultipleCourseHistoryEntries(
      transcriptPreview.matches.map((match) => ({
        label: match.label,
        courseId: match.courseId,
        grade: match.grade,
      })),
      `the imported transcript (${transcriptPreview.filename})`,
    );
  }

  function handleAddBulkHistoryText() {
    const trimmedText = bulkHistoryText.trim();
    if (!trimmedText) {
      setErrorMessage('Paste a few course codes or transcript lines before adding them.');
      return;
    }

    const parsedText = parseTranscriptText(trimmedText, 'Bulk paste');
    if (!parsedText.matches.length) {
      setErrorMessage(
        'SchedulerSync could not confidently match any Cornell classes from that pasted text yet.',
      );
      return;
    }

    addMultipleCourseHistoryEntries(
      parsedText.matches.map((match) => ({
        label: match.label,
        courseId: match.courseId,
        grade: match.grade,
      })),
      'the pasted class list',
    );
    setBulkHistoryText('');
  }

  async function requestPlan(message: string | null, nextFilledCourseIds: string[]) {
    const trimmedMessage = (message?.trim() || generatedPlannerRequest).trim();
    const missingFields: string[] = [];
    if (!profile.major) {
      missingFields.push('major');
    }
    if (!profile.classYear) {
      missingFields.push('class year');
    }
    if (!profile.term) {
      missingFields.push('term');
    }

    if (missingFields.length) {
      setErrorMessage(
        `Select your ${missingFields.join(', ')} before asking SchedulerSync for a draft plan.`,
      );
      return;
    }

    if (!profile.courseHistory.length) {
      setErrorMessage(
        mode === 'collaborative'
          ? 'Add previous Cornell classes for Partner 1 first so SchedulerSync can calibrate the main schedule draft. Grades are optional.'
          : 'Add your previous Cornell classes first so SchedulerSync can calibrate the credit load. Grades are optional.',
      );
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);

    const optimisticMessages = [...messages, { role: 'user', content: trimmedMessage } as ChatMessage];
    setMessages(optimisticMessages);
    setPrompt(trimmedMessage);

    try {
      const derivedCompletedCourseIds = deriveCompletedCourseIds(profile.courseHistory);
      const response = await planSchedule({
        mode,
        message: trimmedMessage,
        history: messages,
        profile: {
          ...profile,
          languageCode: primaryRequirementInference.languageCode,
          completedCourseIds: derivedCompletedCourseIds,
          fwsCompleted: Math.max(profile.fwsCompleted, inferredFwsCompleted),
          peCoursesCompleted: Math.max(profile.peCoursesCompleted, inferredPeCoursesCompleted),
        },
        partnerProfile: mode === 'collaborative' ? collaborativePartner : null,
        filledCourseIds: nextFilledCourseIds,
      });

      startTransition(() => {
        const sanitizedResponse = sanitizePlanningResponse(response);
        setMessages(response.transcript);
        setPlan(sanitizedResponse);
        setSelectedOptionId(
          sanitizeSelectedOptionId(sanitizedResponse?.selectedOptionId ?? null, sanitizedResponse),
        );
        setFilledCourseIds(nextFilledCourseIds);
        setLastSubmittedPrompt(trimmedMessage);
        setActiveView('student');
      });
    } catch (error) {
      const messageText =
        error instanceof Error
          ? error.message
          : 'SchedulerSync could not build the draft right now. Please try again.';
      setMessages(messages);
      setPrompt(trimmedMessage);
      setErrorMessage(messageText);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleGenerateSchedule() {
    await requestPlan(null, filledCourseIds);
  }

  async function handleSimulateFill(courseId: string, courseCode: string) {
    const nextFilledCourseIds = filledCourseIds.includes(courseId)
      ? filledCourseIds
      : [...filledCourseIds, courseId];

    await requestPlan(
      `${courseCode} filled up in the demo. Keep the same goals and replan around it with a backup.`,
      nextFilledCourseIds,
    );
  }

  async function handleClearSimulation() {
    if (!filledCourseIds.length) {
      return;
    }

    if (plan) {
      await requestPlan(
        'The fill simulation is cleared. Rebuild the same semester goals with the normal catalog.',
        [],
      );
      return;
    }

    setFilledCourseIds([]);
  }

  function handleReset() {
    clearWorkspaceState();
    setMode('solo');
    setProfile(DEFAULT_PROFILE);
    setPartnerProfile(resolvePartner(null));
    setActiveCollaborativePerson('partner1');
    setFilledCourseIds([]);
    setMessages(INITIAL_MESSAGES);
    setPrompt(DEFAULT_PROMPT);
    setLastSubmittedPrompt(null);
    setPlan(null);
    setSelectedOptionId(null);
    setActiveView('planner');
    setHistoryDraftCourseId('');
    setHistoryQuery('');
    setHistoryDraftGrade('');
    setSelectedTranscriptFile(null);
    setTranscriptPreview(null);
    setBulkHistoryText('');
    setHistoryNotice(null);
    setErrorMessage(null);
  }

  function handleLoadSampleData() {
    const sampleMode: PlanningMode = mode === 'collaborative' ? 'collaborative' : 'solo';
    setMode(sampleMode);
    setProfile(SAMPLE_PROFILE);
    setPartnerProfile(
      sampleMode === 'collaborative' ? COLLABORATIVE_SAMPLE_PARTNER : resolvePartner(null),
    );
    setActiveCollaborativePerson('partner1');
    setFilledCourseIds([]);
    setMessages(sampleMode === 'collaborative' ? COLLABORATIVE_SAMPLE_MESSAGES : SAMPLE_MESSAGES);
    setPrompt(DEFAULT_PROMPT);
    setLastSubmittedPrompt(null);
    setPlan(null);
    setSelectedOptionId(null);
    setActiveView('planner');
    setHistoryDraftCourseId('');
    setHistoryQuery('');
    setHistoryDraftGrade('');
    setSelectedTranscriptFile(null);
    setTranscriptPreview(null);
    setBulkHistoryText('');
    setHistoryNotice(null);
    setErrorMessage(null);
  }

  return (
    <main className="app-shell">
      <section className="hero">
        <div className="hero__copy">
          <p className="hero__eyebrow">Cornell Demo MVP</p>
          <h1>SchedulerSync</h1>
          <p className="hero__dek">
            A course-planning studio that turns your semester goals into validated draft schedules,
            then helps you compare tradeoffs, electives, and what happens when a class fills up.
          </p>
        </div>
      </section>

      <nav aria-label="SchedulerSync pages" className="view-switcher">
        {VIEW_OPTIONS.map((view) => (
          <button
            aria-pressed={activeView === view.id}
            className={`view-switcher__button ${
              activeView === view.id ? 'view-switcher__button--active' : ''
            }`}
            key={view.id}
            onClick={() => setActiveView(view.id)}
            type="button"
          >
            <span className="view-switcher__eyebrow">{view.eyebrow}</span>
            <strong>{view.label}</strong>
            <span>{view.description}</span>
            <span className="view-switcher__status">{viewStatusLabels[view.id]}</span>
          </button>
        ))}
      </nav>

      {activeView === 'planner' ? (
        <div className="workspace workspace--single">
          <section className="studio">
          <section className="panel">
            <div className="panel__header">
              <div>
                <p className="eyebrow">Planner Setup</p>
                <h2>Student Snapshot - Information Science</h2>
              </div>
              <div className="panel__actions">
                <button className="text-button" onClick={handleLoadSampleData} type="button">
                  Load sample data
                </button>
                <button className="text-button" onClick={handleReset} type="button">
                  Clear planner
                </button>
              </div>
            </div>

            <div className="token-section">
              <div className="token-section__header">
                <p className="eyebrow">Planning Mode</p>
                <span>Solo gives the cleanest Cornell requirement plan. Collaborative adds partner-aware scoring.</span>
                <span>Collaborative mode currently assumes both students are Information Science majors.</span>
              </div>
              <div className="token-grid">
                {(['solo', 'collaborative'] as const).map((entry) => (
                  <button
                    aria-pressed={mode === entry}
                    className={`token-button ${mode === entry ? 'token-button--active' : ''}`}
                    key={entry}
                    onClick={() => {
                      setMode(entry);
                      if (entry === 'collaborative' && !partnerProfile) {
                        setPartnerProfile(resolvePartner(null));
                      }
                      setActiveCollaborativePerson('partner1');
                    }}
                    type="button"
                  >
                    {entry === 'solo' ? 'Solo planner' : 'Collaborative planner'}
                  </button>
                ))}
              </div>
            </div>

            <div className="brief-grid">
              <label className="field">
                <span>College</span>
                <select
                  onChange={(event) => handleCollegeChange(event.target.value as CollegeName)}
                  value={profile.college}
                >
                  {COLLEGE_OPTIONS.map((college) => (
                    <option key={college} value={college}>
                      {college}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Concentration</span>
                <select
                  onChange={(event) => updateProfile({ concentration: event.target.value })}
                  value={profile.concentration}
                >
                  <option value="">Select a concentration</option>
                  {IS_CONCENTRATION_OPTIONS.map((concentration) => (
                    <option key={concentration} value={concentration}>
                      {concentration}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Class year</span>
                <select
                  onChange={(event) => updateProfile({ classYear: event.target.value })}
                  value={profile.classYear}
                >
                  <option value="">Select your class year</option>
                  {CLASS_YEARS.map((classYear) => (
                    <option key={classYear} value={classYear}>
                      {classYear}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Term</span>
                <select
                  onChange={(event) => updateProfile({ term: event.target.value })}
                  value={profile.term}
                >
                  <option value="">Select a term</option>
                  {TERMS.map((term) => (
                    <option key={term} value={term}>
                      {formatTermLabel(term)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Credit cap</span>
                <select
                  onChange={(event) => updateProfile({ maxCredits: Number(event.target.value) })}
                  value={profile.maxCredits}
                >
                  {[12, 13, 14, 15, 16, 17, 18].map((value) => (
                    <option key={value} value={value}>
                      {value} credits
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {mode === 'collaborative' ? (
              <div className="summary-card summary-card--compact">
                <div className="panel__header">
                  <div>
                    <p className="eyebrow">Partner Context</p>
                    <h3>Collaboration setup</h3>
                  </div>
                </div>
                <div className="field">
                  <span>Collaborative style</span>
                  <div className="token-grid">
                    {(['partner1', 'partner2'] as const).map((person) => (
                      <button
                        aria-pressed={activeCollaborativePerson === person}
                        className={`token-button ${
                          activeCollaborativePerson === person ? 'token-button--active' : ''
                        }`}
                        key={person}
                        onClick={() => setActiveCollaborativePerson(person)}
                        type="button"
                      >
                        {person === 'partner1' ? 'Partner 1' : 'Partner 2'}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="field">
                  <span>Partner 2 name</span>
                  <input
                    onChange={(event) =>
                      updatePartner({
                        name: event.target.value,
                      })
                    }
                    placeholder="Type your collaborator's name"
                    type="text"
                    value={partnerProfile?.name ?? collaborativePartner?.name ?? DEFAULT_PARTNER_PROFILE.name}
                  />
                </label>
                <p className="helper-copy">
                  Collaborative planning is currently scoped to Information Science majors only.
                  SchedulerSync will bias toward shared lunch windows, similar rhythm, and at least
                  one overlap in interest area when possible.
                </p>
                <p className="helper-copy">
                  Partner 1 is the main student profile. Partner 2 keeps a separate previous-class
                  history so you can compare two realistic Information Science paths without
                  merging them together.
                </p>
              </div>
            ) : null}

            <div className="milestone-grid milestone-grid--single">
              <article className="summary-card summary-card--compact">
                <p className="eyebrow">Requirement credit</p>
                <h3>
                  Planner reads these from {mode === 'collaborative' ? activeHistoryOwnerPossessive : 'your'} class history
                </h3>
                <div className="credit-check-list">
                  <span className="credit-check">
                    FWS credit: {activeEffectiveFwsCompleted}/2 counted
                    {activePriorCreditFwsOffset
                      ? ` with ${activePriorCreditFwsOffset} approved prior-credit ${pluralize(
                          activePriorCreditFwsOffset,
                          'offset',
                        )}`
                      : ''}
                  </span>
                  <span className="credit-check">{activeLanguageProgressLabel}</span>
                  <span className="credit-check">
                    PE classes: {activeEffectivePeCoursesCompleted}/2 counted
                  </span>
                </div>
                <p className="helper-copy helper-copy--wide">
                  SchedulerSync now infers these automatically from your logged courses. It treats
                  classes with `FWS` in the title as writing credit, `PE` courses as physical
                  education credit, and prefixes like `SPAN`, `FREN`, or `GERM` as language-sequence
                  progress.
                </p>
                <div className="requirement-shortcut-grid">
                  <div className="requirement-shortcut-group">
                    <p className="eyebrow">Writing shortcuts</p>
                    <div className="token-grid">
                      {[
                        { label: 'One FWS', value: 1 },
                        { label: 'Both FWS', value: 2 },
                      ].map((option) => (
                        <button
                          aria-pressed={activeManualFwsCompleted === option.value}
                          className={`token-button ${
                            activeManualFwsCompleted === option.value ? 'token-button--active' : ''
                          }`}
                          key={option.label}
                          onClick={() =>
                            updateActiveRequirementCount(
                              'fwsCompleted',
                              activeManualFwsCompleted === option.value ? 0 : option.value,
                            )
                          }
                          type="button"
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="requirement-shortcut-group">
                    <p className="eyebrow">PE shortcuts</p>
                    <div className="token-grid">
                      {[
                        { label: 'One PE', value: 1 },
                        { label: 'Both PE', value: 2 },
                      ].map((option) => (
                        <button
                          aria-pressed={activeManualPeCoursesCompleted === option.value}
                          className={`token-button ${
                            activeManualPeCoursesCompleted === option.value
                              ? 'token-button--active'
                              : ''
                          }`}
                          key={option.label}
                          onClick={() =>
                            updateActiveRequirementCount(
                              'peCoursesCompleted',
                              activeManualPeCoursesCompleted === option.value ? 0 : option.value,
                            )
                          }
                          type="button"
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <p className="helper-copy helper-copy--wide">
                  Use these if you already know Cornell counts one or both slots. SchedulerSync uses
                  whichever is higher between the buttons, your logged course history, and any approved
                  prior-credit offsets.
                </p>
                <p className="helper-copy helper-copy--wide">
                  {activeCurrentLanguageName
                    ? activeCompletedLanguageCourseLabels.length
                      ? `Language classes recognized: ${activeCompletedLanguageCourseLabels.join(', ')}.`
                      : `A ${activeCurrentLanguageName.toLowerCase()} sequence is inferred, but no recognized numbered course has been logged yet.`
                    : 'No language sequence has been inferred yet from your previous classes.'}
                </p>
                <p className="helper-copy helper-copy--wide">
                  {collegeConfig.languageRequired
                    ? activeLanguageRequirementComplete
                      ? 'Language requirement currently reads as complete from your logged classes.'
                      : activeNextLanguageCourse
                        ? `Next likely language step: ${activeNextLanguageCourse.code}.`
                        : 'Add any FWS, PE, or language courses to the history list below and the planner will count them automatically.'
                    : collegeConfig.languageHelperCopy}
                </p>
              </article>
            </div>

            <div className="token-section">
              <div className="token-section__header">
                <p className="eyebrow">Approved prior credit</p>
                <span>Use this for official AP, transfer, varsity, marching-band, or PE credit that Cornell has already approved.</span>
              </div>
              <div className="prior-credit-grid">
                {PRIOR_CREDIT_OPTIONS.map((option) => (
                  <button
                    aria-pressed={profile.priorCreditIds.includes(option.id)}
                    className={`prior-credit-card ${
                      profile.priorCreditIds.includes(option.id)
                        ? 'prior-credit-card--active'
                        : ''
                    }`}
                    key={option.id}
                    onClick={() => togglePriorCredit(option.id)}
                    type="button"
                  >
                    <span className="prior-credit-card__eyebrow">{option.effectLabel}</span>
                    <strong>{option.label}</strong>
                    <span>{option.note}</span>
                  </button>
                ))}
              </div>
              <div className="prior-credit-controls">
                <label className="field">
                  <span>Other approved AP / IB / transfer credits</span>
                  <input
                    max={32}
                    min={0}
                    onChange={(event) => {
                      const nextValue = Number(event.target.value);
                      updateProfile({
                        otherApprovedCredits: Number.isFinite(nextValue)
                          ? Math.max(0, Math.min(32, nextValue))
                          : 0,
                      });
                    }}
                    type="number"
                    value={profile.otherApprovedCredits}
                  />
                </label>
              </div>
              <div className="chip-row">
                <span className="summary-chip">{totalApprovedCredits} approved credits tracked</span>
                <span className="summary-chip">{effectiveFwsCompleted}/2 writing slots counted</span>
                <span className="summary-chip">{effectivePeCoursesCompleted}/2 PE classes counted</span>
              </div>
              <p className="helper-copy helper-copy--wide">
                {selectedPriorCreditLabels.length
                  ? `Selected policy-based credit: ${selectedPriorCreditLabels.join(', ')}.`
                  : 'No policy-based credit selections yet.'}
              </p>
              <p className="helper-copy helper-copy--wide">
                {collegeConfig.priorCreditNote}
              </p>
            </div>

            <div className="token-section">
              <div className="token-section__header">
                <p className="eyebrow">{collegeConfig.distributionPickerTitle}</p>
                <span>
                  {mode === 'collaborative'
                    ? `${collegeConfig.distributionPickerDescription} Currently showing ${activeHistoryOwnerLabel}'s completed distribution credit.`
                    : collegeConfig.distributionPickerDescription}
                </span>
              </div>
              <div className="distribution-grid distribution-grid--interactive">
                {activeDistributionCategories.map((category) => (
                  <button
                    aria-pressed={activeCompletedDistributionCodes.includes(category.code)}
                    className={`distribution-chip distribution-chip--interactive ${
                      activeCompletedDistributionCodes.includes(category.code)
                        ? 'distribution-chip--active'
                        : ''
                    }`}
                    key={category.code}
                    onClick={() => toggleDistributionCode(category.code)}
                    type="button"
                  >
                    <strong>{category.code}</strong>
                    <span>{category.label}</span>
                    <span className="distribution-chip__note">
                      {activeCompletedDistributionCodes.includes(category.code)
                        ? 'Completed'
                        : 'Available'}
                    </span>
                  </button>
                ))}
              </div>
              <p className="helper-copy helper-copy--wide">
                {activeCompletedDistributionLabels.length
                  ? `Completed in planner for ${
                      mode === 'collaborative' ? activeHistoryOwnerLabel : 'your profile'
                    }: ${activeCompletedDistributionLabels.join(', ')}.`
                  : `No ${
                      mode === 'collaborative'
                        ? `${activeHistoryOwnerLabel.toLowerCase()}'s `
                        : ''
                    }${collegeConfig.distributionSummaryLabel.toLowerCase()} marked yet.`}
              </p>
            </div>

            <div className="token-section history-focus">
              <div className="token-section__header">
                <div>
                  <p className="eyebrow">Previous Cornell classes</p>
                  <h3>
                    {mode === 'collaborative'
                      ? `Search and add ${activeHistoryOwnerPossessive} course history first`
                      : 'Search and add your course history first'}
                  </h3>
                </div>
                <span className="history-focus__badge">Required before planning</span>
              </div>
              <p className="helper-copy helper-copy--wide">
                {mode === 'collaborative'
                  ? `Currently editing ${activeHistoryOwnerLabel}. Their previous classes stay separate when you switch between partners. `
                  : ''}
                Start typing a code or title like `INFO 1300`, `CS 1110`, `psychology`, or
                `spanish 1230`. SchedulerSync will try to match the course, show what it fills,
                and suggest what it could unlock next.
              </p>
              <div className="quick-add-shell">
                <div className="token-section__header">
                  <p className="eyebrow">Import transcript file</p>
                  <span>
                    Upload a transcript PDF or screenshot, and SchedulerSync will extract text locally
                    before matching past Cornell classes for review.
                  </span>
                </div>
                <div className="history-builder history-builder--wide">
                  <label className="field field--full">
                    <span>Transcript screenshot or PDF</span>
                    <input
                      accept=".pdf,.txt,image/*"
                      onChange={(event) => {
                        setSelectedTranscriptFile(event.target.files?.[0] ?? null);
                        setTranscriptPreview(null);
                        setHistoryNotice(null);
                      }}
                      type="file"
                    />
                  </label>
                  <p className="helper-copy helper-copy--wide">
                    Searchable transcript PDFs are the most reliable. Screenshots also work when local
                    macOS OCR is available.
                  </p>
                  <button
                    className="secondary-button history-builder__button"
                    disabled={isTranscriptImporting}
                    onClick={handleImportTranscript}
                    type="button"
                  >
                    {isTranscriptImporting ? 'Importing transcript...' : 'Import transcript file'}
                  </button>
                </div>
                <p className="helper-copy helper-copy--wide">
                  This runs on your local machine. PDFs, screenshots, and text exports all work,
                  and you can still manually enter anything the import misses.
                </p>
                {selectedTranscriptFile ? (
                  <p className="helper-copy helper-copy--wide">
                    Ready to import: {selectedTranscriptFile.name}
                  </p>
                ) : null}
                {transcriptPreview ? (
                  <article className="history-preview-card transcript-preview-card">
                    <div className="history-preview-card__header">
                      <div>
                        <strong>{transcriptPreview.filename}</strong>
                        <p className="history-item__meta">
                          Extraction method: {transcriptPreview.extractionMethod}
                        </p>
                      </div>
                      <span className="summary-chip">
                        {transcriptPreview.matches.length}{' '}
                        {pluralize(transcriptPreview.matches.length, 'match')}
                      </span>
                    </div>
                    {transcriptPreview.matches.length ? (
                      <div className="transcript-match-list">
                        {transcriptPreview.matches.slice(0, 10).map((match) => (
                          <div className="transcript-match-item" key={match.id}>
                            <strong>{match.label}</strong>
                            <span>
                              {match.grade ? `Grade: ${match.grade}` : 'No grade detected'}
                            </span>
                            <span>Source: {match.sourceLine}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="helper-copy helper-copy--wide">
                        SchedulerSync extracted text from the file, but it did not confidently match
                        any classes yet. You can still use the quick paste box or manual search below.
                      </p>
                    )}
                    {transcriptPreview.unmatchedLines.length ? (
                      <p className="helper-copy helper-copy--wide">
                        Still unmatched: {transcriptPreview.unmatchedLines.join(' • ')}
                      </p>
                    ) : null}
                    <div className="panel__actions">
                      <button
                        className="secondary-button"
                        disabled={!transcriptPreview.matches.length}
                        onClick={handleAddImportedTranscriptMatches}
                        type="button"
                      >
                        Add imported classes
                      </button>
                      <button
                        className="text-button"
                        onClick={() => {
                          setTranscriptPreview(null);
                          setSelectedTranscriptFile(null);
                        }}
                        type="button"
                      >
                        Clear transcript import
                      </button>
                    </div>
                  </article>
                ) : null}
              </div>

              <div className="quick-add-shell">
                <div className="token-section__header">
                  <p className="eyebrow">Quick paste multiple classes</p>
                  <span>
                    Paste course codes or transcript lines separated by new lines or commas to add
                    several classes at once.
                  </span>
                </div>
                <label className="field field--full">
                  <span>Paste a class list</span>
                  <textarea
                    onChange={(event) => setBulkHistoryText(event.target.value)}
                    placeholder={`INFO 1300\nINFO 2450\nENGL 1167 FWS\nSPAN 1220 A-`}
                    value={bulkHistoryText}
                  />
                </label>
                <div className="panel__actions">
                  <button
                    className="secondary-button"
                    onClick={handleAddBulkHistoryText}
                    type="button"
                  >
                    Add pasted classes
                  </button>
                  <button
                    className="text-button"
                    onClick={() => setBulkHistoryText('')}
                    type="button"
                  >
                    Clear pasted text
                  </button>
                </div>
              </div>
              <div className="quick-add-shell">
                <div className="token-section__header">
                  <p className="eyebrow">Quick add Info core</p>
                  <span>
                    Tap completed Information Science anchors to add them to{' '}
                    {mode === 'collaborative'
                      ? `${activeHistoryOwnerPossessive} previously taken classes`
                      : 'your previously taken classes'}{' '}
                    instantly.
                  </span>
                </div>
                <div className="quick-add-grid">
                  {INFO_CORE_QUICK_ADD_BUTTONS.map((button) => {
                    const searchEntry = getSearchableHistoryCourse(button.searchEntryId);
                    if (!searchEntry) {
                      return null;
                    }

                    const isLogged = loggedHistoryLabels.has(normalizeCourseSearch(searchEntry.label));
                    const equivalentLogged = searchEntry.courseId
                      ? loggedHistoryCourseIds.has(searchEntry.courseId)
                      : false;

                    return (
                      <button
                        aria-pressed={isLogged}
                        className={`quick-add-card ${isLogged ? 'quick-add-card--active' : ''}`}
                        key={button.id}
                        onClick={() => toggleQuickAddHistoryCourse(button.searchEntryId)}
                        type="button"
                      >
                        <strong>{button.label}</strong>
                        <span>{button.note}</span>
                        <span className="quick-add-card__status">
                          {isLogged
                            ? 'Logged'
                            : equivalentLogged
                              ? 'Equivalent logged'
                              : 'Tap to add'}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="helper-copy helper-copy--wide">
                  SchedulerSync treats `INFO 2040` and `INFO 2850`, plus `INFO 2950` and
                  `INFO 2951`, as planner equivalents so they do not get double-counted.
                </p>
              </div>

              {historyNotice ? (
                <div className="status-banner" aria-live="polite">
                  {historyNotice}
                </div>
              ) : null}

              <div className="history-search-shell">
                <label className="field field--full history-search-field">
                  <span>Search your previous class here</span>
                  <input
                    onChange={(event) => {
                      setHistoryQuery(event.target.value);
                      setHistoryDraftCourseId('');
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        addCourseHistoryEntry();
                      }
                    }}
                    placeholder="Type a course code or title, then press Enter"
                    type="search"
                    value={historyQuery}
                  />
                </label>
                <p className="helper-copy helper-copy--wide">
                  Search now includes {FALL_2026_ROSTER_COURSE_COUNT} unique Fall 2026 classes from
                  the{' '}
                  <a href={FALL_2026_ROSTER_SOURCE_URL} rel="noreferrer" target="_blank">
                    official Cornell roster
                  </a>
                  .
                </p>

                <div className="history-builder history-builder--wide">
                  <label className="field">
                    <span>Letter grade</span>
                    <select
                      onChange={(event) => setHistoryDraftGrade(event.target.value)}
                      value={historyDraftGrade}
                    >
                      <option value="">No grade entered</option>
                      {GRADE_OPTIONS.map((grade) => (
                        <option key={grade} value={grade}>
                          {grade}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    className="secondary-button history-builder__button"
                    onClick={addCourseHistoryEntry}
                    type="button"
                  >
                    Add to previously taken classes
                  </button>
                </div>

                {resolvedHistoryCourse ? (
                  <article className="history-preview-card">
                    <div className="history-preview-card__header">
                      <div>
                        <strong>{resolvedHistoryCourse.label}</strong>
                        <p className="history-item__meta">
                          {resolvedHistoryCourse.source === 'planner'
                            ? 'Planner-aware match for requirement tracking and next-step guidance'
                            : 'Official Fall 2026 Cornell roster match for faster history logging'}
                        </p>
                      </div>
                      <span className="summary-chip">{resolvedHistoryCourse.sourceLabel}</span>
                    </div>
                    {resolvedHistoryCreditChecks.length ? (
                      <div className="credit-check-list credit-check-list--inline">
                        {resolvedHistoryCreditChecks.map((check) => (
                          <span className="credit-check" key={`preview-${check.id}`}>
                            {check.label}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {resolvedHistoryFulfillmentLabels.length ? (
                      <div className="chip-row">
                        {resolvedHistoryFulfillmentLabels.map((label) => (
                          <span className="summary-chip" key={label}>
                            {label}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <p className="helper-copy helper-copy--wide">
                      {resolvedHistoryCourse.source === 'planner' && resolvedHistoryUnlockLabels.length
                        ? `Could potentially lead to: ${resolvedHistoryUnlockLabels.join(', ')}.`
                        : resolvedHistoryCourse.source === 'planner'
                          ? 'This course is tracked mainly as completed progress rather than a direct prerequisite unlock.'
                          : 'This official roster match is used for history logging and credit-load guidance even when the planner does not map a full unlock path yet.'}
                    </p>
                  </article>
                ) : historyQuery.trim() ? (
                  <div className="history-empty-state">
                    No direct planner match yet. You can still add this as a custom Cornell course,
                    and SchedulerSync will use it for credit-load guidance.
                  </div>
                ) : null}

                <div className="history-match-grid" aria-label="Course suggestions">
                  {historyMatches.map((course) => (
                    <button
                      className={`history-match-card ${
                        historyDraftCourseId === course.id ? 'history-match-card--active' : ''
                      }`}
                      key={course.id}
                      onClick={() => {
                        setHistoryDraftCourseId(course.id);
                        setHistoryQuery(course.label);
                      }}
                      type="button"
                    >
                      <div className="history-match-card__header">
                        <strong>{course.code}</strong>
                        <span>{course.title}</span>
                      </div>
                      <div className="chip-row history-match-card__chips">
                        <span className="summary-chip">{course.sourceLabel}</span>
                        {course.subjectDescription ? (
                          <span className="summary-chip">{course.subjectDescription}</span>
                        ) : null}
                      </div>
                      {getHistoryCreditChecks(course).length ? (
                        <div className="credit-check-list credit-check-list--inline">
                          {getHistoryCreditChecks(course).map((check) => (
                            <span className="credit-check" key={`${course.id}-${check.id}`}>
                              {check.label}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      {course.courseId ? (
                        <div className="chip-row history-match-card__chips">
                          {getCourseFulfillmentLabels(course.courseId)
                            .slice(0, 3)
                            .map((label) => (
                              <span className="summary-chip" key={`${course.id}-${label}`}>
                                {label}
                              </span>
                            ))}
                        </div>
                      ) : null}
                      <p className="history-match-card__next">
                        {course.courseId && getCourseUnlockLabels(course.courseId).length
                          ? `Could lead to: ${getCourseUnlockLabels(course.courseId)
                              .slice(0, 3)
                              .join(', ')}`
                          : course.source === 'planner'
                            ? 'Useful for tracking progress and completed requirements'
                            : 'Official roster match for history, requirement inference, and load guidance'}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {normalizedCourseHistoryEntries.length ? (
                <>
                  <div className="history-list__heading">
                    <p className="eyebrow">Previously taken</p>
                    <span>
                      Only the class name and grade received are shown here
                      {mode === 'collaborative' ? ` for ${activeHistoryOwnerLabel}` : ''}.
                    </span>
                  </div>
                  <div className="history-list">
                    {normalizedCourseHistoryEntries.map((entry) => (
                      <article className="history-item" key={entry.id}>
                        <div className="history-item__header">
                          <strong>{entry.label}</strong>
                          <button
                            className="text-button"
                            onClick={() => removeCourseHistoryEntry(entry.id)}
                            type="button"
                          >
                            Remove
                          </button>
                        </div>
                        <p className="history-item__grade-value">
                          Grade received: {entry.grade || 'Not entered'}
                        </p>
                      </article>
                    ))}
                  </div>
                </>
              ) : null}
              <p className="helper-copy helper-copy--wide">
                {activeCourseHistory.length
                  ? `Logged ${activeCourseHistory.length} previous ${pluralize(
                      activeCourseHistory.length,
                      'class',
                      'classes',
                    )} for ${mode === 'collaborative' ? activeHistoryOwnerLabel : 'your profile'}. Optional grades entered for ${gradedCourseCount}.`
                  : `No previous classes logged yet${
                      mode === 'collaborative' ? ` for ${activeHistoryOwnerLabel}` : ''
                    }. SchedulerSync now requires this before it builds a plan.`}
              </p>
              {historyRequirementHighlights.length ? (
                <p className="helper-copy helper-copy--wide">
                  Requirements already covered from logged history: {historyRequirementHighlights.join(', ')}.
                </p>
              ) : null}
              {historyNextStepLabels.length ? (
                <p className="helper-copy helper-copy--wide">
                  Potential next classes from what you have already taken: {historyNextStepLabels.join(', ')}.
                </p>
              ) : null}
            </div>

            <div className="token-section">
              <div className="token-section__header">
                <p className="eyebrow">Planning priorities</p>
                <span>These directly steer the generated schedule even without a typed prompt.</span>
              </div>
              <div className="token-grid">
                {PREFERENCE_OPTIONS.map((preference) => (
                  <button
                    aria-pressed={profile.preferenceTags.includes(preference.id)}
                    className={`token-button ${
                      profile.preferenceTags.includes(preference.id) ? 'token-button--active' : ''
                    }`}
                    key={preference.id}
                    onClick={() => togglePreference(preference.id)}
                    type="button"
                  >
                    {preference.label}
                  </button>
                ))}
              </div>
              <div className="generate-cta">
                <button
                  className="primary-button primary-button--generate"
                  disabled={isLoading}
                  onClick={handleGenerateSchedule}
                  type="button"
                >
                  {isLoading
                    ? 'Generating schedule...'
                    : plan
                      ? 'Generate updated schedule'
                      : 'Generate schedule'}
                </button>
                <p className="helper-copy helper-copy--wide">
                  SchedulerSync generates directly from your completed history, approved prior
                  credit, college requirements, selected priorities, and one automatic popular-class fit draft when it cleanly works.
                </p>
                {errorMessage ? (
                  <div className="error-banner" aria-live="polite">
                    {errorMessage}
                  </div>
                ) : null}
                {isLoading ? (
                  <div className="status-banner" aria-live="polite">
                    Validating prerequisites, checking conflicts, and rebuilding draft schedules...
                  </div>
                ) : null}
              </div>
            </div>

            {filledCourseIds.length ? (
              <div className="token-section">
                <div className="token-section__header">
                  <p className="eyebrow">Demo pressure</p>
                  <button className="text-button" onClick={handleClearSimulation} type="button">
                    Clear fill simulation
                  </button>
                </div>
                <div className="chip-row">
                  {filledCourseIds.map((courseId) => (
                    <span className="summary-chip" key={courseId}>
                      {COURSE_LABELS[courseId] ?? courseId} marked full
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        </section>
        </div>
      ) : null}

      {activeView === 'student' ? (
        <div className="page-stack">
          {selectedOption ? (
            <section className="results-stage">
              <div className="results-stage__top">
                <WeeklyTimetable option={selectedOption} term={profile.term} />
                {plan ? (
                  <aside className="panel results-stage__options">
                    <div className="panel__header">
                      <div>
                        <p className="eyebrow">Drafts</p>
                        <h2>Choose a schedule</h2>
                      </div>
                    </div>
                    <div className="option-list option-list--sidebar">
                      {plan.scheduleOptions.map((option) => (
                        <ScheduleOptionCard
                          isActive={selectedOption?.id === option.id}
                          key={option.id}
                          onSelect={() => setSelectedOptionId(option.id)}
                          option={option}
                        />
                      ))}
                    </div>
                  </aside>
                ) : null}
              </div>
              {plan?.recommendations.length ? (
                <RecommendationCarousel
                  courseLabels={COURSE_LABELS}
                  filledCourseIds={filledCourseIds}
                  isLoading={isLoading}
                  onSimulateFill={handleSimulateFill}
                  recommendations={plan.recommendations}
                />
              ) : null}
            </section>
          ) : (
            <section className="panel">
              <div className="empty-state-panel">
                <h3>No student draft yet</h3>
                <p>
                  Fill out the planner workspace, log your previous classes, and generate a
                  schedule here.
                </p>
                <button
                  className="secondary-button"
                  onClick={() => setActiveView('planner')}
                  type="button"
                >
                  Go to Planner Workspace
                </button>
              </div>
            </section>
          )}

          <div className="page-cta-row">
            <button
              className="ghost-button"
              onClick={() => setActiveView('planner')}
              type="button"
            >
              Refine planner inputs
            </button>
            <button
              className="ghost-button"
              onClick={() => setActiveView('advisor')}
              type="button"
            >
              Check advisor analysis
            </button>
          </div>
        </div>
      ) : null}

      {activeView === 'advisor' ? (
        <div className="page-stack">
          <section className="panel">
            <div className="panel__header">
              <div>
                <p className="eyebrow">Advisor View</p>
                <h2>What The Advisor Sees</h2>
              </div>
              <span className="helper-copy">
                Degree structure, audit-style progress, and a concise profile overview live here now.
              </span>
            </div>

            <div className="summary-stack">
              <div className="summary-card">
                <h3>{collegeConfig.majorStructureTitle}</h3>
                <ul className="summary-list">
                  {IS_MAJOR_STRUCTURE.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <p className="helper-copy helper-copy--wide">
                  {plannedNewDistributionLabels.length
                    ? `Current draft also adds new ${collegeConfig.distributionSummaryLabel.toLowerCase()}: ${plannedNewDistributionLabels.join(', ')}.`
                    : completedDistributionCodes.length
                      ? `Completed ${collegeConfig.distributionSummaryLabel.toLowerCase()} are already being considered in the audit and planner.`
                      : `Select completed ${collegeConfig.distributionSummaryLabel.toLowerCase()} on the left so the audit and planner can avoid repeats.`}
                </p>
              </div>

              <DegreeAuditPanel
                college={profile.college}
                classYearLabel={summaryClassYearLabel}
                completedCourseIds={primaryRequirementInference.completedCourseIds}
                completedDistributionCodes={completedDistributionCodes}
                completedLanguageCourseLabels={completedLanguageCourseLabels}
                concentration={profile.concentration}
                currentLanguageName={currentLanguageName}
                effectiveFwsCompleted={effectiveFwsCompleted}
                effectivePeCoursesCompleted={effectivePeCoursesCompleted}
                historyEntries={primaryNormalizedCourseHistoryEntries}
                languageRequirementComplete={languageRequirementComplete}
                majorLabel={summaryMajorLabel}
                nextLanguageCourseCode={nextLanguageCourse?.code ?? null}
                priorCreditFwsOffset={priorCreditFwsOffset}
                priorCreditPeOffset={priorCreditPeOffset}
                selectedOption={selectedOption}
                termLabel={summaryTermLabel}
                totalApprovedCredits={totalApprovedCredits}
              />

              <div className="summary-card">
                <h3>Profile snapshot</h3>
                <p>
                  {profile.college} • {summaryClassYearLabel} • {summaryMajorLabel}{' '}
                  {summaryConcentrationLabel}
                </p>
                <p>
                  Planner-aware completions:{' '}
                  {completedCourseLabels.length ? completedCourseLabels.join(', ') : 'none selected'}
                </p>
                <p>
                  Writing requirements counted: {effectiveFwsCompleted}/2 •{' '}
                  {inlineLanguageSummaryLabel} • PE classes counted: {effectivePeCoursesCompleted}
                  /2
                </p>
                <p>
                  Previous classes logged: {profile.courseHistory.length} • Optional grades entered:{' '}
                  {primaryGradedCourseCount}
                </p>
                <p>
                  {totalApprovedCredits} approved credits tracked • Writing offsets:{' '}
                  {priorCreditFwsOffset} • PE offsets: {priorCreditPeOffset}
                </p>
                {completedLanguageCourseLabels.length ? (
                  <p>Language courses: {completedLanguageCourseLabels.join(', ')}</p>
                ) : null}
                {selectedPriorCreditLabels.length ? (
                  <p>Policy-based credit: {selectedPriorCreditLabels.join(', ')}</p>
                ) : null}
                <p>
                  Distribution codes:{' '}
                  {completedDistributionCodes.length
                    ? completedDistributionCodes.join(', ')
                    : 'none marked yet'}
                </p>
              </div>

              <div className="page-cta-row">
                <button
                  className="ghost-button"
                  onClick={() => setActiveView('student')}
                  type="button"
                >
                  View student page
                </button>
                <button
                  className="ghost-button"
                  onClick={() => setActiveView('planner')}
                  type="button"
                >
                  Return to planner workspace
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}

export default App;
