import rosterData from './cornellRoster.fa26.json';

export interface CornellRosterCourseEntry {
  id: string;
  code: string;
  title: string;
  subject: string;
  subjectDescription: string;
  url: string;
}

interface CornellRosterDataset {
  roster: string;
  sourceUrl: string;
  generatedAt: string;
  subjectCount: number;
  courseCount: number;
  courses: CornellRosterCourseEntry[];
}

const dataset = rosterData as CornellRosterDataset;

export const CORNELL_FA26_ROSTER = dataset;
export const CORNELL_FA26_ROSTER_COURSES = dataset.courses;
