export type ChatRole = 'assistant' | 'user';
export type Day = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri';
export type PlanningMode = 'solo' | 'collaborative';
export type RequirementStatus = 'done' | 'next' | 'later';
export type Availability = 'open' | 'nearly_full' | 'full';
export type CollegeName = 'Arts & Sciences' | 'Engineering' | 'CALS';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface CourseHistoryEntry {
  id: string;
  courseId: string | null;
  label: string;
  grade: string;
}

export interface StudentProfile {
  college: CollegeName;
  major: string;
  concentration: string;
  classYear: string;
  term: string;
  maxCredits: number;
  languageCode: string;
  courseHistory: CourseHistoryEntry[];
  completedCourseIds: string[];
  completedDistributionCodes: string[];
  popularCourseIds: string[];
  preferenceTags: string[];
  priorCreditIds: string[];
  otherApprovedCredits: number;
  fwsCompleted: number;
  peCoursesCompleted: number;
}

export interface PartnerProfile {
  id: string;
  name: string;
  major: string;
  courseHistory: CourseHistoryEntry[];
  completedCourseIds: string[];
  completedDistributionCodes: string[];
  fwsCompleted: number;
  peCoursesCompleted: number;
  languageCode: string;
  preferenceTags: string[];
  lunchWindow: string;
  collaborationGoals: string[];
}

export interface PlanningRequest {
  mode: PlanningMode;
  message: string;
  history: ChatMessage[];
  profile: StudentProfile;
  partnerProfile: PartnerProfile | null;
  filledCourseIds: string[];
}

export interface TranscriptImportResponse {
  filename: string;
  extractedText: string;
  extractionMethod: string;
}

export interface CourseMeeting {
  day: Day;
  start: string;
  end: string;
}

export interface CommunitySignal {
  difficultyLabel: string;
  sentimentLabel: string;
  workloadLabel: string;
  summary: string;
  sources: string[];
}

export interface PlannedCourse {
  id: string;
  code: string;
  title: string;
  description?: string;
  credits: number;
  instructor: string;
  meetingPattern: CourseMeeting[];
  meetingSummary: string;
  tags: string[];
  distributionCodes: string[];
  communitySignal: CommunitySignal;
  availability: Availability;
  availabilityLabel: string;
  reason: string;
}

export interface CourseRecommendation extends PlannedCourse {
  fitScore: number;
  prerequisiteStatus: string;
}

export interface ScheduleOption {
  id: string;
  title: string;
  summary: string;
  focusLabel: string;
  totalCredits: number;
  warnings: string[];
  courses: PlannedCourse[];
}

export interface RequirementSignal {
  id: string;
  label: string;
  status: RequirementStatus;
  detail: string;
}

export interface ValidationCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface PlanningResponse {
  transcript: ChatMessage[];
  agentMessage: string;
  plannerHeadline: string;
  summaryBullets: string[];
  detectedPreferences: string[];
  requirementSignals: RequirementSignal[];
  validationChecks: ValidationCheck[];
  collaborationHighlights: string[];
  recommendations: CourseRecommendation[];
  scheduleOptions: ScheduleOption[];
  selectedOptionId: string;
  confidenceLabel: string;
  confidenceReason: string;
  recommendedCreditLoad: number;
  creditLoadRationale: string;
  advisorFallback: string | null;
  sampleDataNote: string;
  requestEcho: string;
}

export interface PlannerWorkspaceState {
  mode: PlanningMode;
  profile: StudentProfile;
  partnerProfile: PartnerProfile | null;
  filledCourseIds: string[];
  messages: ChatMessage[];
  latestPlan: PlanningResponse | null;
  lastPrompt: string;
  lastSubmittedPrompt: string | null;
  selectedOptionId: string | null;
}
