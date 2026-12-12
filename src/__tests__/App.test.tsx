import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import * as transcriptApi from '../api/transcript';
import { STORAGE_KEY } from '../utils/storage';

describe('App', () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('submits a planner brief and renders the Cornell planner dashboard', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          transcript: [
            { role: 'assistant', content: 'Initial planner note' },
            {
              role: 'user',
              content:
                "I'm a rising sophomore in A&S Information Science aiming for the data science concentration.",
            },
            {
              role: 'assistant',
              content:
                'I drafted three Fall 2026 paths. The safest starting point is data science launch.',
            },
          ],
          agentMessage:
            'I drafted three Fall 2026 paths. The safest starting point is data science launch.',
          plannerHeadline: 'Data science launch is the best first draft for Fall 2026.',
          summaryBullets: [
            'Fall 2026 plan for Arts & Sciences Information Science at 15 credits or below',
            'Detected priorities: data science momentum, finish the language requirement',
            'Strongest ready-now anchors from the seeded catalog: INFO 2950, CS 1110, STSCI 2100, SPAN 2090',
          ],
          detectedPreferences: ['data science momentum', 'finish the language requirement'],
          requirementSignals: [
            {
              id: 'programming',
              label: 'Programming requirement',
              status: 'next',
              detail: 'CS 1110 unlocks the programming prerequisite chain for later Info Sci data work.',
            },
          ],
          validationChecks: [
            {
              id: 'prerequisites',
              label: 'Prerequisites',
              passed: true,
              detail: 'Every shown course is either already unlocked or filtered out before ranking.',
            },
          ],
          collaborationHighlights: [],
          recommendations: [
            {
              id: 'INFO2950',
              code: 'INFO 2950',
              title: 'Introduction to Data Science',
              credits: 4,
              instructor: 'Staff',
              meetingPattern: [
                { day: 'Tue', start: '14:55', end: '16:10' },
                { day: 'Thu', start: '14:55', end: '16:10' },
              ],
              meetingSummary: 'Tue/Thu 2:55 PM - 4:10 PM',
              tags: ['data', 'project', 'analytics'],
              distributionCodes: ['SDS-AS'],
              communitySignal: {
                difficultyLabel: 'Challenging',
                sentimentLabel: 'Very positive',
                workloadLabel: 'Project-heavy with weekly coding',
                summary: 'Students usually call it worthwhile but not light.',
                sources: ['Rate My Professors themes', 'r/Cornell chatter'],
              },
              availability: 'nearly_full',
              availabilityLabel: 'Nearly full (7 seats left)',
              reason: 'INFO 2950 is the cleanest next unlock for the data science concentration path.',
              fitScore: 28,
              prerequisiteStatus: 'Ready now',
            },
          ],
          scheduleOptions: [
            {
              id: 'launch-path',
              title: 'Data science launch',
              summary:
                'Pushes directly into the sophomore data-science unlock sequence: programming, INFO 2950, stats, and language completion.',
              focusLabel: 'Recommended next step',
              totalCredits: 15,
              warnings: [],
              courses: [
                {
                  id: 'INFO2950',
                  code: 'INFO 2950',
                  title: 'Introduction to Data Science',
                  credits: 4,
                  instructor: 'Staff',
                  meetingPattern: [
                    { day: 'Tue', start: '14:55', end: '16:10' },
                    { day: 'Thu', start: '14:55', end: '16:10' },
                  ],
                  meetingSummary: 'Tue/Thu 2:55 PM - 4:10 PM',
                  tags: ['data', 'project', 'analytics'],
                  distributionCodes: ['SDS-AS'],
                  communitySignal: {
                    difficultyLabel: 'Challenging',
                    sentimentLabel: 'Very positive',
                    workloadLabel: 'Project-heavy with weekly coding',
                    summary: 'Students usually call it worthwhile but not light.',
                    sources: ['Rate My Professors themes', 'r/Cornell chatter'],
                  },
                  availability: 'nearly_full',
                  availabilityLabel: 'Nearly full (7 seats left)',
                  reason: 'INFO 2950 is the cleanest next unlock for the data science concentration path.',
                },
                {
                  id: 'CS1110',
                  code: 'CS 1110',
                  title: 'Introduction to Computing Using Python',
                  credits: 4,
                  instructor: 'Staff',
                  meetingPattern: [
                    { day: 'Tue', start: '09:05', end: '09:55' },
                    { day: 'Thu', start: '09:05', end: '09:55' },
                  ],
                  meetingSummary: 'Tue/Thu 9:05 AM - 9:55 AM',
                  tags: ['programming', 'project', 'foundation'],
                  distributionCodes: ['SMR-AS'],
                  communitySignal: {
                    difficultyLabel: 'Moderate',
                    sentimentLabel: 'Very positive',
                    workloadLabel: 'Steady weekly coding',
                    summary: 'Students usually see it as a clear technical foundation.',
                    sources: ['Rate My Professors themes', 'r/Cornell chatter'],
                  },
                  availability: 'open',
                  availabilityLabel: 'Open (41 seats left)',
                  reason: 'CS 1110 unlocks the programming prerequisite chain for later Info Sci data work.',
                },
              ],
            },
          ],
          selectedOptionId: 'launch-path',
          confidenceLabel: 'High confidence',
          confidenceReason: 'The planner found three clean options with only minor tradeoffs.',
          recommendedCreditLoad: 14,
          creditLoadRationale:
            'Based on your previous classes and the optional grades you entered, SchedulerSync is targeting about 14 credits.',
          advisorFallback: null,
          sampleDataNote:
            'This MVP uses Cornell-aligned sample data for demo purposes only. It is not a live registrar, degree-audit, or seat-availability feed.',
          requestEcho:
            "I'm a rising sophomore in A&S Information Science aiming for the data science concentration.",
        }),
      }),
    );

    render(<App />);

    fireEvent.change(screen.getByLabelText(/class year/i), {
      target: { value: 'Rising Sophomore' },
    });
    fireEvent.change(screen.getByLabelText(/^term$/i), {
      target: { value: 'Fall 2026' },
    });
    fireEvent.change(screen.getByLabelText(/search your previous class here/i), {
      target: { value: 'INFO1300' },
    });
    fireEvent.change(screen.getAllByLabelText(/letter grade/i)[0], {
      target: { value: 'A-' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add to previously taken classes/i }));
    fireEvent.click(screen.getByRole('button', { name: /generate schedule/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/Data science launch/i).length).toBeGreaterThan(0);
    });

    expect(screen.getAllByText(/INFO 2950 · 4 cr/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/^4 credits$/i)).toBeInTheDocument();
    expect(screen.getByText(/8\/10 difficulty/i)).toBeInTheDocument();
    expect(screen.getByText(/Tue\/Thu 2:55 PM - 4:10 PM/i)).toBeInTheDocument();
    expect(screen.getByText(/Nearly full \(7 seats left\)/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /simulate fill/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /next recommended course/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /advisor view/i }));

    expect(screen.getByText(/Information Science BA Structure/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Progress Tracker/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Profile snapshot/i })).toBeInTheDocument();
    expect(screen.getByText(/Arts & Sciences requirements/i)).toBeInTheDocument();
    expect(screen.getAllByText(/GLC-AS/i).length).toBeGreaterThan(0);
  });

  it('keeps the planner on Information Science while switching college requirement views', () => {
    render(<App />);

    expect(screen.queryByLabelText(/major/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^college$/i), {
      target: { value: 'Engineering' },
    });

    expect(screen.getByText(/Completed Engineering liberal studies tags/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /advisor view/i }));
    expect(screen.getByText(/Engineering requirements/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /step 1 planner workspace/i }));
    fireEvent.change(screen.getByLabelText(/^college$/i), {
      target: { value: 'CALS' },
    });

    expect(screen.getByText(/Completed CALS distribution codes/i)).toBeInTheDocument();
  });

  it('infers PE progress from logged classes while still tracking distributions separately', () => {
    render(<App />);

    fireEvent.click(screen.getAllByRole('button', { name: /ALC-AS/i })[0]);
    fireEvent.change(screen.getByLabelText(/search your previous class here/i), {
      target: { value: 'PE1100' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add to previously taken classes/i }));
    fireEvent.click(screen.getByRole('button', { name: /advisor view/i }));

    expect(screen.getByText(/Distribution codes: ALC-AS/i)).toBeInTheDocument();
    expect(screen.getByText(/PE classes counted: 1\/2/i)).toBeInTheDocument();
    expect(screen.getAllByText(/PE class/i).length).toBeGreaterThan(0);
  });

  it('counts approved prior credit toward writing and PE progress', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /AP English score of 5/i }));
    fireEvent.click(screen.getByRole('button', { name: /Marching band PE credit/i }));
    fireEvent.change(screen.getByLabelText(/other approved ap \/ ib \/ transfer credits/i), {
      target: { value: '6' },
    });
    fireEvent.click(screen.getByRole('button', { name: /advisor view/i }));

    expect(screen.getByText(/9 approved credits tracked/i)).toBeInTheDocument();
    expect(screen.getByText(/Writing requirements counted: 1\/2/i)).toBeInTheDocument();
    expect(screen.getByText(/PE classes counted: 1\/2/i)).toBeInTheDocument();
    expect(
      screen.getAllByText(/AP English score of 5, Marching band PE credit/i).length,
    ).toBeGreaterThan(0);
  });

  it('supports quick buttons for manual FWS and PE counts', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /^Both FWS$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^One PE$/i }));
    fireEvent.click(screen.getByRole('button', { name: /advisor view/i }));

    expect(screen.getByText(/Writing requirements counted: 2\/2/i)).toBeInTheDocument();
    expect(screen.getByText(/PE classes counted: 1\/2/i)).toBeInTheDocument();
  });

  it('adds multiple pasted classes at once to speed up manual entry', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText(/paste a class list/i), {
      target: { value: 'INFO 1300\nINFO 2450\nENGL 1167 FWS' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add pasted classes/i }));

    expect(screen.getByText(/^INFO 1300 Introductory Design and Programming for the Web$/i)).toBeInTheDocument();
    expect(screen.getByText(/^INFO 2450 Communication and Technology$/i)).toBeInTheDocument();
    expect(screen.getByText(/^ENGL 1167 FWS: Writing Data, Culture, and Technology$/i)).toBeInTheDocument();
    expect(screen.getByText(/3 previous classes logged/i)).toBeInTheDocument();
  });

  it('imports a transcript file and lets the user add matched classes', async () => {
    vi.spyOn(transcriptApi, 'importTranscriptFile').mockResolvedValue({
      filename: 'transcript.pdf',
      extractionMethod: 'native macOS PDF extraction',
      extractedText: 'INFO 1300 A-\nINFO 2450 B+\nSPAN 1220 A-',
    });

    render(<App />);

    const transcriptFile = new File(['fake transcript bytes'], 'transcript.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(screen.getByLabelText(/transcript screenshot or pdf/i), {
      target: { files: [transcriptFile] },
    });
    fireEvent.click(screen.getByRole('button', { name: /import transcript file/i }));

    await waitFor(() => {
      expect(screen.getByText(/^transcript\.pdf$/i)).toBeInTheDocument();
      expect(screen.getByText(/^INFO 1300 Introductory Design and Programming for the Web$/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /add imported classes/i }));

    expect(
      screen.getAllByText(/^INFO 1300 Introductory Design and Programming for the Web$/i).length,
    ).toBeGreaterThan(1);
    expect(
      screen.getAllByText(/^INFO 2450 Communication and Technology$/i).length,
    ).toBeGreaterThan(1);
    expect(
      screen.getAllByText(/^SPAN 1220 Elementary Spanish II$/i).length,
    ).toBeGreaterThan(1);
    expect(screen.getByText(/3 previous classes logged/i)).toBeInTheDocument();
  });

  it('shows official concentration buckets and places matching history classes into them', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText(/concentration/i), {
      target: { value: 'Data Science' },
    });
    fireEvent.change(screen.getByLabelText(/search your previous class here/i), {
      target: { value: 'INFO3300' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add to previously taken classes/i }));
    fireEvent.click(screen.getByRole('button', { name: /advisor view/i }));

    expect(screen.getByText(/Data Science concentration/i)).toBeInTheDocument();
    expect(screen.getByText(/A\. Data Analysis/i)).toBeInTheDocument();
    expect(screen.getByText(/B\. Domain Expertise/i)).toBeInTheDocument();
    expect(screen.getByText(/C\. Big Data Ethics, Policy and Society/i)).toBeInTheDocument();
    expect(screen.getByText(/D\. Data Communication/i)).toBeInTheDocument();
    expect(screen.getByText(/INFO 3300 Visual Data Analytics for the Web/i)).toBeInTheDocument();
    expect(screen.getByText(/^Approved electives$/i)).toBeInTheDocument();
  });

  it('keeps collaboration planning scoped to Information Science and sends a custom partner name', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        transcript: [{ role: 'assistant', content: 'Built a collaborative draft.' }],
        agentMessage: 'Built a collaborative draft.',
        plannerHeadline: 'Collaborative draft ready.',
        summaryBullets: [],
        detectedPreferences: [],
        requirementSignals: [],
        validationChecks: [],
        collaborationHighlights: ['Leaves Monday open for lunch with Avery.'],
        recommendations: [],
        scheduleOptions: [
          {
            id: 'launch-path',
            title: 'Data science launch',
            summary: 'Collaborative launch path',
            focusLabel: 'Recommended next step',
            totalCredits: 12,
            warnings: [],
            courses: [],
          },
        ],
        selectedOptionId: 'launch-path',
        confidenceLabel: 'High confidence',
        confidenceReason: 'The planner found a workable overlap.',
        recommendedCreditLoad: 14,
        creditLoadRationale: 'Collaborative rationale',
        advisorFallback: null,
        sampleDataNote: 'Demo note',
        requestEcho: 'Collaborative request',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /collaborative planner/i }));
    expect(screen.getByText(/information science majors only/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/partner 2 name/i), {
      target: { value: 'Avery' },
    });
    fireEvent.change(screen.getByLabelText(/class year/i), {
      target: { value: 'Rising Sophomore' },
    });
    fireEvent.change(screen.getByLabelText(/^term$/i), {
      target: { value: 'Fall 2026' },
    });
    fireEvent.change(screen.getByLabelText(/search your previous class here/i), {
      target: { value: 'INFO1300' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add to previously taken classes/i }));
    fireEvent.click(screen.getByRole('button', { name: /generate schedule/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const requestInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const payload = JSON.parse(String(requestInit.body)) as {
      partnerProfile: { name: string; major: string };
    };

    expect(payload.partnerProfile.name).toBe('Avery');
    expect(payload.partnerProfile.major).toBe('Information Science');
  });

  it('loads collaborative sample data with separate partner histories and keeps the toggle consistent', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /collaborative planner/i }));
    fireEvent.click(screen.getByRole('button', { name: /load sample data/i }));

    expect(screen.getByLabelText(/partner 2 name/i)).toHaveValue('Avery');
    expect(screen.getByLabelText(/class year/i)).toHaveValue('Rising Sophomore');
    expect(screen.getByLabelText(/^term$/i)).toHaveValue('Fall 2026');
    expect(screen.getByText(/^INFO 2450 Communication and Technology$/i)).toBeInTheDocument();
    expect(screen.queryByText(/^MATH 1110 Calculus I$/i)).not.toBeInTheDocument();
    expect(
      screen.getByText(/Logged 7 previous classes for Partner 1/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /SCD-AS Social Difference/i }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: /GLC-AS Global Citizenship/i }),
    ).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByRole('button', { name: /^Partner 2$/i }));

    expect(screen.getByText(/^MATH 1110 Calculus I$/i)).toBeInTheDocument();
    expect(screen.queryByText(/^INFO 2450 Communication and Technology$/i)).not.toBeInTheDocument();
    expect(
      screen.getByText(/Logged 7 previous classes for Partner 2/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /SCD-AS Social Difference/i }),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(
      screen.getByRole('button', { name: /GLC-AS Global Citizenship/i }),
    ).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: /^Partner 1$/i }));

    expect(screen.getByText(/^INFO 2450 Communication and Technology$/i)).toBeInTheDocument();
    expect(screen.queryByText(/^MATH 1110 Calculus I$/i)).not.toBeInTheDocument();
  });

  it('strips the retired EAS 1540 fit draft from saved student-view plans', () => {
    window.history.replaceState({}, '', '/#student');
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        mode: 'solo',
        profile: {
          college: 'Arts & Sciences',
          major: 'Information Science',
          concentration: 'Data Science',
          classYear: 'Rising Sophomore',
          term: 'Fall 2026',
          maxCredits: 15,
          languageCode: 'SPAN',
          courseHistory: [
            {
              id: 'history-1',
              courseId: 'INFO1300',
              label: 'INFO 1300',
              grade: 'A-',
            },
          ],
          completedCourseIds: ['INFO1300'],
          completedDistributionCodes: [],
          popularCourseIds: [],
          preferenceTags: ['data'],
          priorCreditIds: [],
          otherApprovedCredits: 0,
          fwsCompleted: 1,
          peCoursesCompleted: 2,
        },
        partnerProfile: null,
        filledCourseIds: [],
        messages: [{ role: 'assistant', content: 'hello' }],
        latestPlan: {
          transcript: [],
          agentMessage: 'Saved plan',
          plannerHeadline: 'Saved plan',
          summaryBullets: ['Automatic popular-class fit added to the draft set: EAS 1540 fit'],
          detectedPreferences: [],
          requirementSignals: [],
          validationChecks: [],
          collaborationHighlights: [],
          recommendations: [],
          scheduleOptions: [
            {
              id: 'launch-path',
              title: 'Data science launch',
              summary: 'Launch path',
              focusLabel: 'Recommended next step',
              totalCredits: 15,
              warnings: [],
              courses: [],
            },
            {
              id: 'popular-eas1540',
              title: 'EAS 1540 fit',
              summary: 'Retired option',
              focusLabel: 'Popular elective fit',
              totalCredits: 15,
              warnings: [],
              courses: [],
            },
          ],
          selectedOptionId: 'popular-eas1540',
          confidenceLabel: 'High confidence',
          confidenceReason: 'Saved response',
          recommendedCreditLoad: 15,
          creditLoadRationale: 'Saved rationale',
          advisorFallback: null,
          sampleDataNote: 'Saved note',
          requestEcho: 'Saved request',
        },
        lastPrompt: '',
        lastSubmittedPrompt: null,
        selectedOptionId: 'popular-eas1540',
      }),
    );

    render(<App />);

    expect(screen.queryByText(/EAS 1540 fit/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Data science launch/i).length).toBeGreaterThan(0);
  });

  it('shows requirement fills and next-step suggestions when a student types a previous class', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText(/search your previous class here/i), {
      target: { value: 'CS1110' },
    });

    expect(screen.getAllByText(/Programming requirement/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/CS 2110/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /add to previously taken classes/i }));

    expect(
      screen.getByText(/Potential next classes from what you have already taken:/i),
    ).toBeInTheDocument();
  });

  it('infers FWS and language credit directly from logged course titles and codes', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText(/search your previous class here/i), {
      target: { value: 'ENGL 1167' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add to previously taken classes/i }));

    fireEvent.change(screen.getByLabelText(/search your previous class here/i), {
      target: { value: 'SPAN1210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add to previously taken classes/i }));

    expect(screen.getAllByText(/FWS credit/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Spanish language sequence/i).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /advisor view/i }));
    expect(screen.getByText(/Writing requirements counted: 1\/2/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Language Spanish \(next: SPAN 1220\)/i).length).toBeGreaterThan(0);
  });

  it('quick-add Info core buttons log completed classes without typing a search query', () => {
    render(<App />);

    fireEvent.click(screen.getAllByRole('button', { name: /INFO 1300/i })[0]);

    expect(
      screen.getByText(/INFO 1300 Introductory Design and Programming for the Web/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Logged 1 previous class/i)).toBeInTheDocument();
  });

  it('surfaces official Cornell roster matches beyond the seeded planner catalog', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText(/search your previous class here/i), {
      target: { value: 'First-year Team Projects' },
    });

    expect(screen.getAllByText(/Official Fall 2026 Cornell roster match/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /add to previously taken classes/i }));

    expect(screen.getByText(/INFO 1998 First-year Team Projects/i)).toBeInTheDocument();
  });

  it('loads sample data into the planner with one click', () => {
    render(<App />);

    fireEvent.click(screen.getAllByRole('button', { name: /load sample data/i })[0]);

    expect(screen.getByDisplayValue('Data Science')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Fall 2026')).toBeInTheDocument();
    expect(screen.getByText(/Logged 7 previous classes/i)).toBeInTheDocument();
    expect(screen.queryByText(/Popular classes/i)).not.toBeInTheDocument();
  });

  it('requires previous course history before planning', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText(/class year/i), {
      target: { value: 'Rising Sophomore' },
    });
    fireEvent.change(screen.getByLabelText(/^term$/i), {
      target: { value: 'Fall 2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /generate schedule/i }));

    expect(
      screen.getByText(/add your previous cornell classes first/i),
    ).toBeInTheDocument();
  });
});
