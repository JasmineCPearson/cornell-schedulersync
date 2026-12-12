import { CSSProperties, useMemo, useState } from 'react';
import {
  COURSE_LABELS,
  getCanonicalCourse,
  matchHistoryCourseFromText,
} from '../constants/courseCatalog';
import {
  IS_APPROVED_ELECTIVE_NOTE,
  IS_CONCENTRATION_DEFINITIONS,
  type ConcentrationBucketDefinition,
  type ConcentrationPlanDefinition,
} from '../constants/concentrationRequirements';
import {
  AS_DISTRIBUTION_CATEGORIES,
  COLLEGE_REQUIREMENT_CONFIG,
  ENGINEERING_DISTRIBUTION_CATEGORIES,
  mapDistributionCodesForCollege,
} from '../constants/requirements';
import type { CollegeName, CourseHistoryEntry, ScheduleOption } from '../types';
import { getHistoryCreditChecks } from '../utils/historyRequirements';

type AuditStatus = 'done' | 'planned' | 'remaining';
type AuditView = 'official' | 'planned';
type AuditFilter = 'full' | 'college' | 'major';

interface AuditNode {
  id: string;
  label: string;
  status: AuditStatus;
  note?: string;
  ruleLabel?: string;
  trailing?: string;
  children?: AuditNode[];
}

interface DegreeAuditPanelProps {
  college: CollegeName;
  classYearLabel: string;
  majorLabel: string;
  concentration: string;
  termLabel: string;
  historyEntries: CourseHistoryEntry[];
  completedCourseIds: string[];
  completedLanguageCourseLabels: string[];
  currentLanguageName: string | null;
  nextLanguageCourseCode: string | null;
  languageRequirementComplete: boolean;
  effectiveFwsCompleted: number;
  priorCreditFwsOffset: number;
  effectivePeCoursesCompleted: number;
  priorCreditPeOffset: number;
  completedDistributionCodes: string[];
  totalApprovedCredits: number;
  selectedOption: ScheduleOption | null;
}

interface ProgressCounts {
  done: number;
  planned: number;
  remaining: number;
}

interface TrackedCourseRecord {
  key: string;
  code: string;
  compactCode: string;
  title: string;
  label: string;
  status: Extract<AuditStatus, 'done' | 'planned'>;
  trailing: string;
}

interface BucketProgress {
  bucket: ConcentrationBucketDefinition;
  matchedCourses: TrackedCourseRecord[];
  status: AuditStatus;
}

interface PlanProgress {
  plan: ConcentrationPlanDefinition;
  bucketResults: BucketProgress[];
  score: [number, number, number, number];
  status: AuditStatus;
  usedCourseKeys: Set<string>;
}

const INFO_FOUNDATION_OPTIONS = ['INFO1200', 'INFO1260'] as const;
const NETWORKS_OPTIONS = ['INFO2850'] as const;
const DATA_CORE_OPTIONS = ['INFO2950'] as const;
const PROGRAMMING_OPTIONS = ['CS1110'] as const;
const STATISTICS_OPTIONS = ['STSCI2100'] as const;
const CALCULUS_OPTIONS = ['MATH1110', 'MATH1120'] as const;

function combineStatuses(children: AuditNode[]): AuditStatus {
  if (!children.length) {
    return 'remaining';
  }
  if (children.every((child) => child.status === 'done')) {
    return 'done';
  }
  if (children.some((child) => child.status !== 'remaining')) {
    return 'planned';
  }
  return 'remaining';
}

function combineAlternativeStatuses(children: AuditNode[]): AuditStatus {
  if (children.some((child) => child.status === 'done')) {
    return 'done';
  }
  if (children.some((child) => child.status === 'planned')) {
    return 'planned';
  }
  return 'remaining';
}

function summarizeCounts(nodes: AuditNode[]): ProgressCounts {
  return nodes.reduce<ProgressCounts>(
    (counts, node) => {
      if (node.status === 'done') {
        counts.done += 1;
      } else if (node.status === 'planned') {
        counts.planned += 1;
      } else {
        counts.remaining += 1;
      }
      return counts;
    },
    { done: 0, planned: 0, remaining: 0 },
  );
}

function formatGroupTrailing(children: AuditNode[]) {
  const counts = summarizeCounts(children);
  return `${counts.done}/${children.length} complete`;
}

function progressPercent(count: number, total: number) {
  if (!total) {
    return 0;
  }
  return (count / total) * 100;
}

function flattenTrackedNodes(nodes: AuditNode[]) {
  return nodes.flatMap((node) => node.children ?? []);
}

function historyStatusText(entry: CourseHistoryEntry) {
  return entry.grade ? `Logged • ${entry.grade}` : 'Logged in history';
}

function buildCourseLeaf(
  courseId: string,
  status: AuditStatus,
  trailing: string,
): AuditNode {
  return {
    id: `${courseId}-${status}`,
    label: COURSE_LABELS[courseId] ?? courseId,
    status,
    trailing,
  };
}

function compactCourseCode(code: string): string {
  return code.replace(/[^A-Z0-9]+/gi, '').toUpperCase();
}

function extractCourseCodeFromLabel(label: string): string | null {
  const match = label.match(/\b([A-Z]+)\s*(\d{4})\b/i);
  if (!match) {
    return null;
  }

  return `${match[1]?.toUpperCase()} ${match[2]}`;
}

function extractCourseTitleFromLabel(label: string, code: string | null): string {
  if (!code) {
    return label.trim();
  }

  const stripped = label.replace(new RegExp(`^${code.replace(/\s+/, '\\s*')}\\s*`, 'i'), '').trim();
  return stripped || label.trim();
}

function trackedHistoryCourse(entry: CourseHistoryEntry): TrackedCourseRecord | null {
  const matchedCourse = matchHistoryCourseFromText(entry.label);
  const canonicalCourse = entry.courseId ? getCanonicalCourse(entry.courseId) : null;
  const parsedCode = extractCourseCodeFromLabel(entry.label);
  const code = matchedCourse?.code ?? parsedCode ?? canonicalCourse?.code ?? null;

  if (!code) {
    return null;
  }

  const title =
    matchedCourse?.title ??
    extractCourseTitleFromLabel(entry.label, parsedCode) ??
    canonicalCourse?.title ??
    entry.label;

  return {
    key: `history:${entry.id}`,
    code,
    compactCode: compactCourseCode(code),
    title,
    label: matchedCourse?.label ?? `${code} ${title}`.trim(),
    status: 'done',
    trailing: historyStatusText(entry),
  };
}

function trackedPlannedCourse(course: ScheduleOption['courses'][number], termLabel: string): TrackedCourseRecord {
  return {
    key: `planned:${course.id}`,
    code: course.code,
    compactCode: compactCourseCode(course.code),
    title: course.title,
    label: `${course.code} ${course.title}`.trim(),
    status: 'planned',
    trailing: `Planned in ${termLabel}`,
  };
}

function bucketStatusFromMatches(matches: TrackedCourseRecord[], minCount: number): AuditStatus {
  if (matches.length >= minCount) {
    return matches.every((course) => course.status === 'done') ? 'done' : 'planned';
  }

  return matches.length > 0 ? 'planned' : 'remaining';
}

function compareScores(left: readonly number[], right: readonly number[]): number {
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const delta = (left[index] ?? 0) - (right[index] ?? 0);
    if (delta !== 0) {
      return delta;
    }
  }

  return 0;
}

function combinations<T>(items: readonly T[], size: number): T[][] {
  if (size === 0) {
    return [[]];
  }

  if (size > items.length) {
    return [];
  }

  if (size === 1) {
    return items.map((item) => [item]);
  }

  const results: T[][] = [];

  items.forEach((item, index) => {
    combinations(items.slice(index + 1), size - 1).forEach((tail) => {
      results.push([item, ...tail]);
    });
  });

  return results;
}

function candidateSelections(
  eligibleCourses: TrackedCourseRecord[],
  minCount: number,
): TrackedCourseRecord[][] {
  const selections: TrackedCourseRecord[][] = [];

  for (let size = Math.min(minCount, eligibleCourses.length); size >= 0; size -= 1) {
    selections.push(...combinations(eligibleCourses, size));
  }

  return selections.sort((left, right) => {
    const leftDone = left.filter((course) => course.status === 'done').length;
    const rightDone = right.filter((course) => course.status === 'done').length;
    return compareScores(
      [leftDone, left.length, left.reduce((sum, course) => sum + (course.status === 'done' ? 2 : 1), 0)],
      [rightDone, right.length, right.reduce((sum, course) => sum + (course.status === 'done' ? 2 : 1), 0)],
    );
  }).reverse();
}

function resolvePlanProgress(
  plan: ConcentrationPlanDefinition,
  availableCourses: TrackedCourseRecord[],
): PlanProgress {
  let bestResult: PlanProgress | null = null;

  function walk(
    bucketIndex: number,
    usedCourseKeys: Set<string>,
    bucketResults: BucketProgress[],
  ) {
    if (bucketIndex >= plan.buckets.length) {
      const fullyDoneBuckets = bucketResults.filter((bucket) => bucket.status === 'done').length;
      const coveredBuckets = bucketResults.filter((bucket) => bucket.status !== 'remaining').length;
      const doneCourses = bucketResults.reduce(
        (count, bucket) =>
          count + bucket.matchedCourses.filter((course) => course.status === 'done').length,
        0,
      );
      const countedCourses = bucketResults.reduce(
        (count, bucket) => count + bucket.matchedCourses.length,
        0,
      );
      const candidate: PlanProgress = {
        plan,
        bucketResults,
        score: [fullyDoneBuckets, coveredBuckets, doneCourses, countedCourses],
        status: combineStatuses(
          bucketResults.map((bucket) => ({
            id: bucket.bucket.id,
            label: bucket.bucket.label,
            status: bucket.status,
          })),
        ),
        usedCourseKeys,
      };

      if (!bestResult || compareScores(candidate.score, bestResult.score) > 0) {
        bestResult = candidate;
      }
      return;
    }

    const bucket = plan.buckets[bucketIndex];
    const eligibleCourses = availableCourses.filter(
      (course) =>
        !usedCourseKeys.has(course.key) &&
        bucket.courseOptions.some(
          (option) => compactCourseCode(option.code) === course.compactCode,
        ),
    );

    candidateSelections(eligibleCourses, bucket.minCount).forEach((selection) => {
      const nextUsed = new Set(usedCourseKeys);
      selection.forEach((course) => nextUsed.add(course.key));
      walk(bucketIndex + 1, nextUsed, [
        ...bucketResults,
        {
          bucket,
          matchedCourses: selection,
          status: bucketStatusFromMatches(selection, bucket.minCount),
        },
      ]);
    });
  }

  walk(0, new Set<string>(), []);

  return (
    bestResult ?? {
      plan,
      bucketResults: plan.buckets.map((bucket) => ({
        bucket,
        matchedCourses: [],
        status: 'remaining' as const,
      })),
      score: [0, 0, 0, 0],
      status: 'remaining',
      usedCourseKeys: new Set<string>(),
    }
  );
}

function buildBucketNode(
  bucketProgress: BucketProgress,
  availableCourses: TrackedCourseRecord[],
): AuditNode {
  const counted = Math.min(bucketProgress.bucket.minCount, bucketProgress.matchedCourses.length);
  const childLeaves = bucketProgress.bucket.courseOptions.map((option) => {
    const matchingCourses = availableCourses.filter(
      (course) => course.compactCode === compactCourseCode(option.code),
    );
    const completedMatch = matchingCourses.find((course) => course.status === 'done');
    const plannedMatch = matchingCourses.find((course) => course.status === 'planned');
    const status: AuditStatus = completedMatch
      ? 'done'
      : plannedMatch
        ? 'planned'
        : 'remaining';

    return {
      id: `${bucketProgress.bucket.id}-${compactCourseCode(option.code)}`,
      label: `${option.code} ${option.title}`,
      status,
      trailing: completedMatch?.trailing ?? plannedMatch?.trailing ?? `${option.hours} credits`,
    };
  });

  return {
    id: bucketProgress.bucket.id,
    label: bucketProgress.bucket.label,
    status: bucketProgress.status,
    note: bucketProgress.bucket.note,
    ruleLabel: bucketProgress.bucket.ruleLabel,
    trailing:
      bucketProgress.status === 'remaining'
        ? 'Still required'
        : `${counted}/${bucketProgress.bucket.minCount} counted`,
    children: childLeaves,
  };
}

function buildPlanNode(
  planProgress: PlanProgress,
  availableCourses: TrackedCourseRecord[],
): AuditNode {
  const bucketNodes = planProgress.bucketResults.map((bucket) =>
    buildBucketNode(bucket, availableCourses),
  );
  const bucketCount = bucketNodes.length;
  const onTrackBuckets = bucketNodes.filter((bucket) => bucket.status !== 'remaining').length;

  return {
    id: planProgress.plan.id,
    label: planProgress.plan.label,
    status: planProgress.status,
    note: planProgress.plan.note,
    ruleLabel: `${bucketCount} ${bucketCount === 1 ? 'bucket' : 'buckets'}`,
    trailing:
      planProgress.status === 'done'
        ? 'Path satisfied'
        : `${onTrackBuckets}/${bucketCount} buckets on track`,
    children: bucketNodes,
  };
}

function electiveFamily(course: TrackedCourseRecord): string {
  if (course.compactCode === 'INFO2300' || course.compactCode === 'INFO2310') {
    return 'INFO2300-INFO2310';
  }

  if (course.compactCode === 'INFO4900') {
    return 'INFO4900';
  }

  return course.compactCode;
}

function isApprovedElectiveCourse(course: TrackedCourseRecord): boolean {
  if (['INFO2300', 'INFO2310', 'CS2110', 'CS3110', 'CS3410'].includes(course.compactCode)) {
    return true;
  }

  const infoMatch = course.compactCode.match(/^INFO(\d{4})$/);
  if (!infoMatch) {
    return false;
  }

  const courseNumber = Number(infoMatch[1]);
  if (Number.isNaN(courseNumber) || courseNumber < 3000) {
    return false;
  }

  return !['INFO4910', 'INFO4997', 'INFO4998'].includes(course.compactCode);
}

function buildAlternativeRequirement(
  id: string,
  label: string,
  courseIds: readonly string[],
  completedCourseIds: Set<string>,
  plannedCourseIds: Set<string>,
  ruleLabel: string,
  termLabel: string,
): AuditNode {
  const children = courseIds.map((courseId) =>
    buildCourseLeaf(
      courseId,
      completedCourseIds.has(courseId)
        ? 'done'
        : plannedCourseIds.has(courseId)
          ? 'planned'
          : 'remaining',
      completedCourseIds.has(courseId)
        ? 'Completed'
        : plannedCourseIds.has(courseId)
          ? `Planned in ${termLabel}`
          : 'Still needed',
    ),
  );
  const status = combineAlternativeStatuses(children);

  return {
    id,
    label,
    status,
    ruleLabel,
    trailing:
      status === 'done'
        ? 'Satisfied'
        : status === 'planned'
          ? `Planned in ${termLabel}`
          : 'Still needed',
    children,
  };
}

function buildProgressGroup(id: string, label: string, children: AuditNode[], note?: string): AuditNode {
  return {
    id,
    label,
    status: combineStatuses(children),
    note,
    trailing: formatGroupTrailing(children),
    children,
  };
}

function buildCategoryChildren(
  categories: readonly { code: string; label: string }[],
  completedCodes: string[],
  plannedCodes: Set<string>,
  termLabel: string,
) {
  return categories.map((category) => ({
    id: `distribution-${category.code}`,
    label: `${category.code} ${category.label}`,
    status: completedCodes.includes(category.code)
      ? ('done' as const)
      : plannedCodes.has(category.code)
        ? ('planned' as const)
        : ('remaining' as const),
    trailing: completedCodes.includes(category.code)
      ? 'Completed'
      : plannedCodes.has(category.code)
        ? `Planned in ${termLabel}`
        : 'Open area',
  }));
}

function buildProgressSlots(
  prefix: string,
  labelPrefix: string,
  requiredCount: number,
  completedCount: number,
  plannedCount: number,
  termLabel: string,
) {
  return Array.from({ length: requiredCount }, (_, index) => {
    const slotNumber = index + 1;
    const status: AuditStatus =
      slotNumber <= completedCount
        ? 'done'
        : slotNumber <= plannedCount
          ? 'planned'
          : 'remaining';

    return {
      id: `${prefix}-${slotNumber}`,
      label: `${labelPrefix} ${slotNumber}`,
      status,
      trailing:
        status === 'done'
          ? 'Completed'
          : status === 'planned'
            ? `Planned in ${termLabel}`
            : 'Still needed',
    };
  });
}

function AuditProgressBar({
  label,
  counts,
}: {
  label: string;
  counts: ProgressCounts;
}) {
  const total = counts.done + counts.planned + counts.remaining;

  return (
    <article className="audit-progress">
      <div className="audit-progress__header">
        <strong>{label}</strong>
        <span>
          {counts.done} complete • {counts.planned} planned • {counts.remaining} remaining
        </span>
      </div>
      <div className="audit-progress__bar" aria-hidden="true">
        <span
          className="audit-progress__segment audit-progress__segment--done"
          style={{ width: `${progressPercent(counts.done, total)}%` }}
        />
        <span
          className="audit-progress__segment audit-progress__segment--planned"
          style={{ width: `${progressPercent(counts.planned, total)}%` }}
        />
        <span
          className="audit-progress__segment audit-progress__segment--remaining"
          style={{ width: `${progressPercent(counts.remaining, total)}%` }}
        />
      </div>
      <div className="audit-progress__legend">
        <span className="audit-progress__legend-item audit-progress__legend-item--done">
          {counts.done}
        </span>
        <span className="audit-progress__legend-item audit-progress__legend-item--planned">
          {counts.planned}
        </span>
        <span className="audit-progress__legend-item audit-progress__legend-item--remaining">
          {counts.remaining}
        </span>
      </div>
    </article>
  );
}

function AuditNodeRow({
  node,
  depth,
  collapsedIds,
  onToggle,
}: {
  node: AuditNode;
  depth: number;
  collapsedIds: Set<string>;
  onToggle: (nodeId: string) => void;
}) {
  const hasChildren = Boolean(node.children?.length);
  const isCollapsed = hasChildren ? collapsedIds.has(node.id) : false;

  return (
    <div
      className={`audit-node audit-node--${node.status} ${
        hasChildren ? 'audit-node--group' : 'audit-node--leaf'
      }`}
      style={{ '--audit-depth': depth } as CSSProperties}
    >
      <button
        aria-expanded={hasChildren ? !isCollapsed : undefined}
        className="audit-node__row"
        onClick={() => {
          if (hasChildren) {
            onToggle(node.id);
          }
        }}
        type="button"
      >
        <span className={`audit-node__status audit-node__status--${node.status}`}>
          {node.status === 'remaining' ? '−' : '✓'}
        </span>
        <span className="audit-node__content">
          <span className="audit-node__title-row">
            <strong>{node.label}</strong>
            {node.ruleLabel ? <span className="audit-node__rule">{node.ruleLabel}</span> : null}
          </span>
          {node.note ? <span className="audit-node__note">{node.note}</span> : null}
        </span>
        {node.trailing ? <span className="audit-node__trailing">{node.trailing}</span> : null}
        {hasChildren ? (
          <span className="audit-node__caret" aria-hidden="true">
            {isCollapsed ? '▸' : '▾'}
          </span>
        ) : null}
      </button>

      {hasChildren && !isCollapsed ? (
        <div className="audit-node__children">
          {node.children?.map((child) => (
            <AuditNodeRow
              collapsedIds={collapsedIds}
              depth={depth + 1}
              key={child.id}
              node={child}
              onToggle={onToggle}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function DegreeAuditPanel({
  college,
  classYearLabel,
  majorLabel,
  concentration,
  termLabel,
  historyEntries,
  completedCourseIds,
  completedLanguageCourseLabels,
  currentLanguageName,
  nextLanguageCourseCode,
  languageRequirementComplete,
  effectiveFwsCompleted,
  priorCreditFwsOffset,
  effectivePeCoursesCompleted,
  priorCreditPeOffset,
  completedDistributionCodes,
  totalApprovedCredits,
  selectedOption,
}: DegreeAuditPanelProps) {
  const [viewMode, setViewMode] = useState<AuditView>('planned');
  const [auditFilter, setAuditFilter] = useState<AuditFilter>('full');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());

  const auditTree = useMemo(() => {
    const collegeConfig = COLLEGE_REQUIREMENT_CONFIG[college];
    const includePlanned = viewMode === 'planned';
    const completedCourseIdSet = new Set(completedCourseIds);
    const plannedCourseIdSet = new Set(
      includePlanned ? selectedOption?.courses.map((course) => course.id) ?? [] : [],
    );
    const plannedDistributionCodes = new Set(
      includePlanned
        ? selectedOption?.courses.flatMap((course) =>
            mapDistributionCodesForCollege(
              course.distributionCodes ?? [],
              college,
              course.code,
              course.title,
            ),
          ) ?? []
        : [],
    );
    const availableCourses: TrackedCourseRecord[] = [
      ...historyEntries
        .map((entry) => trackedHistoryCourse(entry))
        .filter((entry): entry is TrackedCourseRecord => entry !== null),
      ...(includePlanned
        ? selectedOption?.courses.map((course) => trackedPlannedCourse(course, termLabel)) ?? []
        : []),
    ];

    const fwsHistoryEntries = historyEntries
      .filter((entry) => getHistoryCreditChecks(entry).some((check) => check.id === 'fws'))
      .slice(0, 2);
    const peHistoryEntries = historyEntries
      .filter((entry) => getHistoryCreditChecks(entry).some((check) => check.id === 'pe'))
      .slice(0, 2);

    const fwsChildren: AuditNode[] = [
      ...fwsHistoryEntries.map((entry) => ({
        id: `${entry.id}-fws`,
        label: entry.label,
        status: 'done' as const,
        trailing: historyStatusText(entry),
      })),
      ...Array.from({ length: priorCreditFwsOffset }, (_, index) => ({
        id: `prior-fws-${index}`,
        label: 'Approved writing credit',
        status: 'done' as const,
        trailing: 'Policy-based credit',
      })),
    ];

    if (includePlanned && effectiveFwsCompleted < 2 && plannedCourseIdSet.has('ENGL1167')) {
      fwsChildren.push(buildCourseLeaf('ENGL1167', 'planned', `Planned in ${termLabel}`));
    }

    while (fwsChildren.length < 2) {
      fwsChildren.push({
        id: `fws-slot-${fwsChildren.length + 1}`,
        label: `FWS slot ${fwsChildren.length + 1}`,
        status: 'remaining',
        trailing: 'Still needed',
      });
    }

    const languageChildren: AuditNode[] = currentLanguageName
      ? [
          ...completedLanguageCourseLabels.map((label, index) => ({
            id: `language-complete-${index}`,
            label,
            status: 'done' as const,
            trailing: 'Completed sequence step',
          })),
        ]
      : [];

    if (currentLanguageName && !languageRequirementComplete && nextLanguageCourseCode) {
      languageChildren.push({
        id: 'language-next-step',
        label: nextLanguageCourseCode,
        status:
          includePlanned &&
          Array.from(plannedCourseIdSet).some(
            (courseId) => COURSE_LABELS[courseId]?.startsWith(nextLanguageCourseCode) ?? false,
          )
            ? 'planned'
            : 'remaining',
        trailing:
          includePlanned &&
          Array.from(plannedCourseIdSet).some(
            (courseId) => COURSE_LABELS[courseId]?.startsWith(nextLanguageCourseCode) ?? false,
          )
            ? `Planned in ${termLabel}`
            : 'Next likely course',
      });
    }

    if (!languageChildren.length) {
      languageChildren.push({
        id: 'language-undetected',
        label: 'Language sequence not detected yet',
        status: 'remaining',
        trailing: 'Add a language class to history',
      });
    }

    const peChildren: AuditNode[] = [
      ...peHistoryEntries.map((entry) => ({
        id: `${entry.id}-pe`,
        label: entry.label,
        status: 'done' as const,
        trailing: historyStatusText(entry),
      })),
      ...Array.from({ length: priorCreditPeOffset }, (_, index) => ({
        id: `prior-pe-${index}`,
        label: 'Approved PE credit',
        status: 'done' as const,
        trailing: 'Policy-based credit',
      })),
    ];

    while (peChildren.length < 2) {
      peChildren.push({
        id: `pe-slot-${peChildren.length + 1}`,
        label: `PE class slot ${peChildren.length + 1}`,
        status: 'remaining',
        trailing: 'Still needed',
      });
    }

    const writingNode: AuditNode = {
      id: 'writing',
      label: college === 'CALS' ? 'Written expression momentum' : 'Writing seminars',
      status: effectiveFwsCompleted >= 2 ? 'done' : combineStatuses(fwsChildren),
      ruleLabel: college === 'Engineering' ? '2 FWS' : college === 'CALS' ? 'WRT-focused' : 'complete 2',
      trailing:
        college === 'CALS'
          ? `${Math.min(effectiveFwsCompleted, 2)}/2 writing-heavy slots inferred`
          : `${Math.min(effectiveFwsCompleted, 2)}/2 counted`,
      children: fwsChildren,
    };

    const peNode: AuditNode = {
      id: 'pe',
      label: 'Physical education',
      status: effectivePeCoursesCompleted >= 2 ? 'done' : combineStatuses(peChildren),
      ruleLabel: '2 PE classes',
      trailing: `${Math.min(effectivePeCoursesCompleted, 2)}/2 PE counted`,
      children: peChildren,
    };

    let collegeChildren: AuditNode[];

    if (college === 'Engineering') {
      const completedLsTags = ENGINEERING_DISTRIBUTION_CATEGORIES.filter((category) =>
        completedDistributionCodes.includes(category.code),
      ).map((category) => ({
        id: `engineering-complete-${category.code}`,
        label: `${category.code} ${category.label}`,
        status: 'done' as const,
        trailing: 'Completed tag',
      }));
      const plannedLsTags = ENGINEERING_DISTRIBUTION_CATEGORIES.filter(
        (category) =>
          !completedDistributionCodes.includes(category.code) &&
          plannedDistributionCodes.has(category.code),
      ).map((category) => ({
        id: `engineering-planned-${category.code}`,
        label: `${category.code} ${category.label}`,
        status: 'planned' as const,
        trailing: `Planned in ${termLabel}`,
      }));
      const engineeringLiberalStudiesChildren: AuditNode[] = [
        ...completedLsTags,
        ...plannedLsTags,
      ].slice(0, 6);

      while (engineeringLiberalStudiesChildren.length < 6) {
        engineeringLiberalStudiesChildren.push({
          id: `engineering-ls-slot-${engineeringLiberalStudiesChildren.length + 1}`,
          label: `Liberal studies slot ${engineeringLiberalStudiesChildren.length + 1}`,
          status: 'remaining',
          trailing: 'Still needed',
        });
      }

      const engineeringCommunicationStatus: AuditStatus = completedDistributionCodes.includes('CE')
        ? 'done'
        : plannedDistributionCodes.has('CE')
          ? 'planned'
          : 'remaining';

      collegeChildren = [
        {
          ...writingNode,
          label: 'First-year writing seminars',
        },
        {
          id: 'liberal-studies',
          label: 'Liberal studies tracker',
          status:
            completedLsTags.length >= 6
              ? 'done'
              : completedLsTags.length + plannedLsTags.length > 0
                ? 'planned'
                : 'remaining',
          ruleLabel: '6 courses / 18 credits',
          note:
            'SchedulerSync uses liberal-studies tags as a quick progress read here. Exact credit counting and petitions still belong in advising.',
          trailing: `${Math.min(completedLsTags.length, 6)}/6 tags logged`,
          children: engineeringLiberalStudiesChildren,
        },
        {
          id: 'communication',
          label: 'Engineering communications',
          status: engineeringCommunicationStatus,
          ruleLabel: 'CE',
          trailing:
            engineeringCommunicationStatus === 'done'
              ? 'Completed'
              : engineeringCommunicationStatus === 'planned'
                ? `Planned in ${termLabel}`
                : 'Still advisor-tracked',
          children: [
            {
              id: 'communication-slot',
              label: 'Communications requirement',
              status: engineeringCommunicationStatus,
              trailing:
                engineeringCommunicationStatus === 'done'
                  ? 'Completed'
                  : engineeringCommunicationStatus === 'planned'
                    ? `Planned in ${termLabel}`
                    : 'Needs an approved CE path',
            },
          ],
        },
        peNode,
        {
          id: 'credits',
          label: 'BS credit thresholds',
          status: totalApprovedCredits ? 'planned' : 'remaining',
          ruleLabel: 'advisor tracked',
          trailing: totalApprovedCredits
            ? `${totalApprovedCredits} approved credits logged`
            : 'Still tracked manually',
          children: [
            {
              id: 'credits-engineering-total',
              label: 'Major-specific Engineering total',
              status: 'remaining',
              trailing: 'Varies by program and advising path',
            },
          ],
        },
      ];
    } else if (college === 'CALS') {
      const completedDataCount =
        (completedDistributionCodes.includes('DLS-AG') ? 1 : 0) +
        (completedDistributionCodes.includes('DLG-AG') ? 1 : 0);
      const plannedDataCount =
        (completedDistributionCodes.includes('DLS-AG') || plannedDistributionCodes.has('DLS-AG')
          ? 1
          : 0) +
        (completedDistributionCodes.includes('DLG-AG') || plannedDistributionCodes.has('DLG-AG')
          ? 1
          : 0);
      const completedCultureCount = ['CA-AG', 'HA-AG', 'LA-AG', 'SBA-AG'].filter((code) =>
        completedDistributionCodes.includes(code),
      ).length;
      const plannedCultureCount = new Set(
        ['CA-AG', 'HA-AG', 'LA-AG', 'SBA-AG'].filter(
          (code) =>
            completedDistributionCodes.includes(code) || plannedDistributionCodes.has(code),
        ),
      ).size;
      const completedExpressionCount = Math.min(
        3,
        effectiveFwsCompleted +
          (completedDistributionCodes.includes('WRT-AG') ? 1 : 0) +
          (completedDistributionCodes.includes('ORL-AG') ? 1 : 0),
      );
      const plannedExpressionCount = Math.min(
        3,
        completedExpressionCount +
          (plannedDistributionCodes.has('WRT-AG') ? 1 : 0) +
          (plannedDistributionCodes.has('ORL-AG') ? 1 : 0),
      );
      const calsSingleCodeNode = (
        id: string,
        label: string,
        code: string,
        ruleLabel = 'complete 1',
      ): AuditNode => ({
        id,
        label,
        status: completedDistributionCodes.includes(code)
          ? 'done'
          : plannedDistributionCodes.has(code)
            ? 'planned'
            : 'remaining',
        ruleLabel,
        trailing: completedDistributionCodes.includes(code)
          ? 'Completed'
          : plannedDistributionCodes.has(code)
            ? `Planned in ${termLabel}`
            : 'Still needed',
        children: [
          {
            id: `${id}-${code}`,
            label: `${code} ${collegeConfig.distributionCategories.find((category) => category.code === code)?.label ?? code}`,
            status: completedDistributionCodes.includes(code)
              ? 'done'
              : plannedDistributionCodes.has(code)
                ? 'planned'
                : 'remaining',
            trailing: completedDistributionCodes.includes(code)
              ? 'Completed'
              : plannedDistributionCodes.has(code)
                ? `Planned in ${termLabel}`
                : 'Open area',
          },
        ],
      });

      collegeChildren = [
        writingNode,
        {
          id: 'expression',
          label: 'Written and oral expression',
          status:
            completedExpressionCount >= 3
              ? 'done'
              : plannedExpressionCount > 0
                ? 'planned'
                : 'remaining',
          ruleLabel: '3 expression courses',
          trailing: `${Math.min(completedExpressionCount, 3)}/3 tracked`,
          children: buildProgressSlots(
            'cals-expression',
            'Expression slot',
            3,
            completedExpressionCount,
            plannedExpressionCount,
            termLabel,
          ),
        },
        {
          id: 'data-literacy',
          label: 'Data literacy',
          status:
            completedDataCount >= 2
              ? 'done'
              : plannedDataCount > 0
                ? 'planned'
                : 'remaining',
          ruleLabel: '2 courses',
          trailing: `${Math.min(completedDataCount, 2)}/2 tracked`,
          children: [
            {
              id: 'data-literacy-statistics',
              label: 'DLS-AG statistics slot',
              status: completedDistributionCodes.includes('DLS-AG')
                ? 'done'
                : plannedDistributionCodes.has('DLS-AG')
                  ? 'planned'
                  : 'remaining',
              trailing: completedDistributionCodes.includes('DLS-AG')
                ? 'Completed'
                : plannedDistributionCodes.has('DLS-AG')
                  ? `Planned in ${termLabel}`
                  : 'Still needed',
            },
            {
              id: 'data-literacy-follow-up',
              label: 'Second data literacy slot',
              status:
                completedDistributionCodes.includes('DLG-AG')
                  ? 'done'
                  : plannedDistributionCodes.has('DLG-AG')
                    ? 'planned'
                    : 'remaining',
              trailing: completedDistributionCodes.includes('DLG-AG')
                ? 'Completed'
                : plannedDistributionCodes.has('DLG-AG')
                  ? `Planned in ${termLabel}`
                  : 'Still needed',
            },
          ],
        },
        calsSingleCodeNode('biological-science', 'Biological sciences', 'BSC-AG'),
        calsSingleCodeNode('afs', 'Agriculture, food systems, and human nutrition', 'AFS-AG'),
        calsSingleCodeNode('physical-science', 'Physical sciences', 'PSC-AG'),
        calsSingleCodeNode('sustainability', 'Sustainability challenges', 'SCH-AG'),
        calsSingleCodeNode('ethics', 'Ethics', 'ETH-AG'),
        calsSingleCodeNode('diversity', 'Human diversity', 'D-AG'),
        {
          id: 'culture-history',
          label: 'Cultural, social, and historical understanding',
          status:
            completedCultureCount >= 2
              ? 'done'
              : plannedCultureCount > 0
                ? 'planned'
                : 'remaining',
          ruleLabel: '2 areas',
          trailing: `${Math.min(completedCultureCount, 2)}/2 tracked`,
          children: buildProgressSlots(
            'cals-culture',
            'Breadth slot',
            2,
            Math.min(completedCultureCount, 2),
            Math.min(plannedCultureCount, 2),
            termLabel,
          ),
        },
        calsSingleCodeNode('e3', 'E3 learning milestone', 'EEE-AG', 'milestone'),
        peNode,
        {
          id: 'credits',
          label: 'Credits and residency',
          status: totalApprovedCredits ? 'planned' : 'remaining',
          ruleLabel: '75 CALS credits',
          trailing: totalApprovedCredits
            ? `${totalApprovedCredits} approved credits logged`
            : 'Still tracked manually',
          children: [
            {
              id: 'credits-120',
              label: '120 total credits',
              status: totalApprovedCredits ? 'planned' : 'remaining',
              trailing: totalApprovedCredits
                ? `${totalApprovedCredits} outside-credit units noted`
                : 'Need full transcript context',
            },
            {
              id: 'credits-75-cals',
              label: '75 CALS credits',
              status: 'remaining',
              trailing: 'Advisor-facing in this MVP',
            },
          ],
        },
      ];
    } else {
      collegeChildren = [
        writingNode,
        {
          id: 'language',
          label: 'Language requirement',
          status: languageRequirementComplete ? 'done' : combineStatuses(languageChildren),
          ruleLabel: 'through 2000+',
          trailing: languageRequirementComplete
            ? 'Requirement complete'
            : currentLanguageName
              ? 'In progress'
              : 'No sequence yet',
          children: languageChildren,
        },
        peNode,
        {
          id: 'distribution',
          label: 'A&S distribution areas',
          status: combineStatuses(
            buildCategoryChildren(
              AS_DISTRIBUTION_CATEGORIES,
              completedDistributionCodes,
              plannedDistributionCodes,
              termLabel,
            ),
          ),
          ruleLabel: `${AS_DISTRIBUTION_CATEGORIES.length} areas`,
          trailing: `${completedDistributionCodes.length}/${AS_DISTRIBUTION_CATEGORIES.length} done`,
          children: buildCategoryChildren(
            AS_DISTRIBUTION_CATEGORIES,
            completedDistributionCodes,
            plannedDistributionCodes,
            termLabel,
          ),
        },
        {
          id: 'credits',
          label: 'Credits and residency',
          status: totalApprovedCredits ? 'planned' : 'remaining',
          ruleLabel: 'advisor tracked',
          trailing: totalApprovedCredits
            ? `${totalApprovedCredits} approved credits logged`
            : 'Still tracked manually',
          children: [
            {
              id: 'credits-120',
              label: '120 total credits',
              status: totalApprovedCredits ? 'planned' : 'remaining',
              trailing: totalApprovedCredits
                ? `${totalApprovedCredits} outside-credit units noted`
                : 'Need full transcript context',
            },
            {
              id: 'credits-100-as',
              label: '100 Arts & Sciences credits',
              status: 'remaining',
              trailing: 'Advisor-facing in this MVP',
            },
          ],
        },
      ];
    }

    const majorChildren: AuditNode[] = [
      buildAlternativeRequirement(
        'info-foundation',
        'INFO foundation',
        INFO_FOUNDATION_OPTIONS,
        completedCourseIdSet,
        plannedCourseIdSet,
        'fulfill any',
        termLabel,
      ),
      buildAlternativeRequirement(
        'info1300',
        'INFO 1300 core',
        ['INFO1300'],
        completedCourseIdSet,
        plannedCourseIdSet,
        'fulfill all',
        termLabel,
      ),
      buildAlternativeRequirement(
        'info2450',
        'INFO 2450 core',
        ['INFO2450'],
        completedCourseIdSet,
        plannedCourseIdSet,
        'fulfill all',
        termLabel,
      ),
      buildAlternativeRequirement(
        'networks',
        'Networks core',
        NETWORKS_OPTIONS,
        completedCourseIdSet,
        plannedCourseIdSet,
        'fulfill all',
        termLabel,
      ),
      buildAlternativeRequirement(
        'data-core',
        'INFO 2950 / 2951 core',
        DATA_CORE_OPTIONS,
        completedCourseIdSet,
        plannedCourseIdSet,
        'fulfill all',
        termLabel,
      ),
      buildAlternativeRequirement(
        'programming',
        'Programming requirement',
        PROGRAMMING_OPTIONS,
        completedCourseIdSet,
        plannedCourseIdSet,
        'fulfill any',
        termLabel,
      ),
      buildAlternativeRequirement(
        'statistics',
        'Statistics requirement',
        STATISTICS_OPTIONS,
        completedCourseIdSet,
        plannedCourseIdSet,
        'fulfill all',
        termLabel,
      ),
      buildAlternativeRequirement(
        'calculus',
        'Calculus requirement',
        CALCULUS_OPTIONS,
        completedCourseIdSet,
        plannedCourseIdSet,
        'fulfill any',
        termLabel,
      ),
    ];

    const concentrationDefinition =
      concentration && concentration in IS_CONCENTRATION_DEFINITIONS
        ? IS_CONCENTRATION_DEFINITIONS[concentration as keyof typeof IS_CONCENTRATION_DEFINITIONS]
        : null;
    const concentrationPlanResults =
      concentrationDefinition?.plans.map((plan) => resolvePlanProgress(plan, availableCourses)) ?? [];
    const bestConcentrationPlan = concentrationPlanResults.reduce<PlanProgress | null>(
      (bestPlan, candidatePlan) =>
        !bestPlan || compareScores(candidatePlan.score, bestPlan.score) > 0
          ? candidatePlan
          : bestPlan,
      null,
    );
    const concentrationPlanNodes = concentrationPlanResults.map((planProgress) =>
      buildPlanNode(planProgress, availableCourses),
    );
    const concentrationNode: AuditNode = concentrationDefinition
      ? {
          id: 'track-group',
          label: `${concentrationDefinition.name} concentration`,
          status: bestConcentrationPlan?.status ?? 'remaining',
          note: [
            concentrationDefinition.summary,
            concentrationDefinition.plans.length === 1
              ? concentrationDefinition.plans[0]?.note
              : undefined,
          ]
            .filter(Boolean)
            .join(' '),
          trailing:
            bestConcentrationPlan?.status === 'done'
              ? 'Concentration satisfied'
              : `${bestConcentrationPlan?.bucketResults.filter((bucket) => bucket.status !== 'remaining').length ?? 0}/${bestConcentrationPlan?.bucketResults.length ?? 0} buckets on track`,
          children:
            concentrationDefinition.plans.length === 1
              ? concentrationPlanNodes[0]?.children ?? []
              : concentrationPlanNodes,
        }
      : {
          id: 'track-group',
          label: 'Concentration path',
          status: 'remaining',
          note: 'Select an official Information Science concentration to see the category-by-category course buckets.',
          trailing: 'Still required',
          children: [
            {
              id: 'track-group-empty',
              label: 'Pick a concentration',
              status: 'remaining',
              trailing: 'Still needed',
            },
          ],
        };

    const concentrationUsedKeys = bestConcentrationPlan?.usedCourseKeys ?? new Set<string>();
    const usedElectiveFamilies = new Set<string>();
    const countedElectives = availableCourses
      .filter(
        (course) =>
          !concentrationUsedKeys.has(course.key) && isApprovedElectiveCourse(course),
      )
      .sort((left, right) => {
        if (left.status !== right.status) {
          return left.status === 'done' ? -1 : 1;
        }

        const leftIsInfo = left.compactCode.startsWith('INFO');
        const rightIsInfo = right.compactCode.startsWith('INFO');
        if (leftIsInfo !== rightIsInfo) {
          return Number(rightIsInfo) - Number(leftIsInfo);
        }

        return left.code.localeCompare(right.code);
      })
      .filter((course) => {
        const family = electiveFamily(course);
        if (usedElectiveFamilies.has(family)) {
          return false;
        }
        usedElectiveFamilies.add(family);
        return true;
      })
      .slice(0, 3);
    const approvedElectivesNode: AuditNode = {
      id: 'electives-group',
      label: 'Approved electives',
      status:
        countedElectives.filter((course) => course.status === 'done').length >= 3
          ? 'done'
          : countedElectives.length > 0
            ? 'planned'
            : 'remaining',
      note: IS_APPROVED_ELECTIVE_NOTE,
      ruleLabel: '3 courses',
      trailing: `${Math.min(countedElectives.length, 3)}/3 counted`,
      children: [
        ...countedElectives.map((course) => ({
          id: `elective-${course.key}`,
          label: course.label,
          status: course.status,
          trailing: course.trailing,
        })),
        ...Array.from({ length: Math.max(0, 3 - countedElectives.length) }, (_, index) => ({
          id: `elective-slot-${index + 1}`,
          label: `Approved elective slot ${countedElectives.length + index + 1}`,
          status: 'remaining' as const,
          trailing: 'Still needed',
        })),
      ],
    };

    return [
      buildProgressGroup(
        'college-group',
        collegeConfig.auditCollegeLabel,
        collegeChildren,
        'College-wide requirements, distribution areas, and milestone checks.',
      ),
      buildProgressGroup(
        'major-group',
        majorLabel,
        majorChildren,
        'Core major requirements mapped against completed and drafted coursework.',
      ),
      concentrationNode,
      approvedElectivesNode,
    ];
  }, [
    college,
    completedCourseIds,
    completedDistributionCodes,
    completedLanguageCourseLabels,
    concentration,
    currentLanguageName,
    effectiveFwsCompleted,
    effectivePeCoursesCompleted,
    historyEntries,
    languageRequirementComplete,
    majorLabel,
    nextLanguageCourseCode,
    priorCreditFwsOffset,
    priorCreditPeOffset,
    selectedOption,
    termLabel,
    totalApprovedCredits,
    viewMode,
  ]);

  const visibleTree = auditTree.filter((group) =>
    auditFilter === 'full'
      ? true
      : auditFilter === 'college'
        ? group.id === 'college-group'
        : group.id !== 'college-group',
  );

  const requirementCounts = summarizeCounts(flattenTrackedNodes(auditTree));
  const milestoneCounts = summarizeCounts(
    flattenTrackedNodes(auditTree.filter((group) => group.id === 'college-group')),
  );

  function toggleCollapsed(nodeId: string) {
    setCollapsedIds((current) => {
      const next = new Set(current);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }

  return (
    <div className="summary-card degree-audit-card">
      <div className="degree-audit__header">
        <div>
          <p className="eyebrow">Degree Audit</p>
          <h3>Progress Tracker</h3>
          <p className="degree-audit__identity">
            {majorLabel} • {classYearLabel} • {termLabel}
          </p>
        </div>
        <div className="degree-audit__summary">
          <span>{viewMode === 'planned' ? 'Planned progress' : 'Official progress'}</span>
          <strong>{concentration || 'Concentration optional'}</strong>
        </div>
      </div>

      <div className="degree-audit__progress-grid">
        <AuditProgressBar counts={requirementCounts} label="All Requirements" />
        <AuditProgressBar counts={milestoneCounts} label="Milestones" />
      </div>

      <div className="degree-audit__toolbar">
        <div className="degree-audit__toggle" aria-label="Audit view mode">
          <button
            className={viewMode === 'official' ? 'degree-audit__toggle-button degree-audit__toggle-button--active' : 'degree-audit__toggle-button'}
            onClick={() => setViewMode('official')}
            type="button"
          >
            Official
          </button>
          <button
            className={viewMode === 'planned' ? 'degree-audit__toggle-button degree-audit__toggle-button--active' : 'degree-audit__toggle-button'}
            onClick={() => setViewMode('planned')}
            type="button"
          >
            Planned
          </button>
        </div>

        <label className="degree-audit__filter">
          <span>Audit scope</span>
          <select
            onChange={(event) => setAuditFilter(event.target.value as AuditFilter)}
            value={auditFilter}
          >
            <option value="full">Full audit</option>
            <option value="college">College only</option>
            <option value="major">Major only</option>
          </select>
        </label>
      </div>

      <div className="degree-audit__tree">
        {visibleTree.map((node) => (
          <AuditNodeRow
            collapsedIds={collapsedIds}
            depth={0}
            key={node.id}
            node={node}
            onToggle={toggleCollapsed}
          />
        ))}
      </div>

      <p className="helper-copy helper-copy--wide degree-audit__footnote">
        This is a Stellic-inspired Cornell audit view built from your logged history, approved
        prior credit, and the current draft plan. It is still a planner layer, not an official
        degree audit.
      </p>
    </div>
  );
}
