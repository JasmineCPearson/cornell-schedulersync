export interface RequirementCourseOption {
  code: string;
  title: string;
  hours: string;
}

export interface ConcentrationBucketDefinition {
  id: string;
  label: string;
  ruleLabel: string;
  minCount: number;
  note?: string;
  courseOptions: readonly RequirementCourseOption[];
}

export interface ConcentrationPlanDefinition {
  id: string;
  label: string;
  note?: string;
  buckets: readonly ConcentrationBucketDefinition[];
}

export interface ConcentrationDefinition {
  name: string;
  summary: string;
  plans: readonly ConcentrationPlanDefinition[];
}

function course(code: string, title: string, hours: string): RequirementCourseOption {
  return { code, title, hours };
}

const SPECIAL_TOPIC_INFO = course('INFO 4940', 'Special Topics in Information Science', '1-4');
const SPECIAL_TOPIC_COMM = course('COMM 4940', 'Special Topics in Communication', '1-3');

export const IS_CONCENTRATION_OPTIONS = [
  'Behavioral Science',
  'Data Science',
  'Digital Culture and Production',
  'Information Ethics, Law, and Policy',
  'Interactive Technologies',
  'Networks, Crowds, and Markets',
  'UX (User Experience)',
] as const;

export type ISConcentrationName = (typeof IS_CONCENTRATION_OPTIONS)[number];

export const IS_CONCENTRATION_DEFINITIONS: Record<ISConcentrationName, ConcentrationDefinition> = {
  'Behavioral Science': {
    name: 'Behavioral Science',
    summary:
      'Behavioral Science asks for two social-behavior courses plus one social-data-analytics course and one behavior-in-context course.',
    plans: [
      {
        id: 'behavioral-science',
        label: 'Behavioral Science requirements',
        note: 'One course from section C can come from any of the sociological, network, or design context lists.',
        buckets: [
          {
            id: 'behavioral-a',
            label: 'A. Understanding Social Behavior',
            ruleLabel: 'choose 2',
            minCount: 2,
            courseOptions: [
              course('INFO 4430', 'Teams and Technology', '3'),
              course('INFO 4450', 'Computer-Mediated Communication', '3'),
              course('INFO 4490', 'Social Behavior and Technology', '3'),
              course('INFO 4500', 'Language and Technology', '3'),
              course('INFO 4505', 'Computing and Global Development', '3'),
              SPECIAL_TOPIC_INFO,
              course('COMM 4380', 'Communication in Virtual Worlds', '3'),
              course('PSYCH 3800', 'Social Cognition', '3'),
            ],
          },
          {
            id: 'behavioral-b',
            label: 'B. Social Data Analytics',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 3300', 'Visual Data Analytics for the Web', '3'),
              course('INFO 3950', 'Data Analytics for Information Science', '3'),
              course('INFO 4100', 'Learning Analytics', '3'),
              course('INFO 4300', 'Language and Information', '3'),
              course('INFO 4350', 'Conversations and Information', '3'),
              SPECIAL_TOPIC_INFO,
              course('CS 3780', 'Introduction to Machine Learning', '4'),
              course('CS 4740', 'Natural Language Processing', '4'),
            ],
          },
          {
            id: 'behavioral-c',
            label: 'C. Behavior in Context',
            ruleLabel: 'choose 1',
            minCount: 1,
            note: 'Pick one course from the sociological, network, or design context lists.',
            courseOptions: [
              course('INFO 3200', 'Technology, Behavior and Society', '3'),
              course('INFO 4140', 'Law, Policy, and Politics of Cybersecurity', '3'),
              SPECIAL_TOPIC_INFO,
              course('INFO 4360', 'Communication Networks and Social Capital', '3'),
              SPECIAL_TOPIC_COMM,
              course('INFO 3450', 'Human-Computer Interaction Design', '3'),
              course('INFO 4240', 'Designing Technology for Social Impact', '4'),
              course('INFO 4400', 'Qualitative User Research and Design Methods', '3'),
            ],
          },
        ],
      },
    ],
  },
  'Data Science': {
    name: 'Data Science',
    summary:
      'Data Science uses four one-course buckets: data analysis, domain expertise, ethics/policy, and data communication.',
    plans: [
      {
        id: 'data-science',
        label: 'Data Science requirements',
        buckets: [
          {
            id: 'data-science-a',
            label: 'A. Data Analysis',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 3300', 'Visual Data Analytics for the Web', '3'),
              course('INFO 3900', 'Causal Inference', '3'),
              course('INFO 3950', 'Data Analytics for Information Science', '3'),
              SPECIAL_TOPIC_INFO,
              course('CS 3780', 'Introduction to Machine Learning', '4'),
              course('ORIE 3120', 'Practical Tools for Operations Research, Machine Learning and Data Science', '4'),
              course('ORIE 3741', 'Learning with Big Messy Data', '4'),
              course('ORIE 4740', 'Statistical Data Mining I', '4'),
              course('STSCI 3740', 'Data Mining and Machine Learning', '4'),
            ],
          },
          {
            id: 'data-science-b',
            label: 'B. Domain Expertise',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 2770', 'Excursions in Computational Sustainability', '3'),
              course('INFO 3130', 'Data and the State: How Governments See People and Places', '4'),
              course('INFO 3350', 'Text Mining History and Literature', '3'),
              course('INFO 3370', 'Studying Social Inequality Using Data Science', '3'),
              course('INFO 4100', 'Learning Analytics', '3'),
              course('INFO 4120', 'Ubiquitous Computing', '3'),
              course('INFO 4300', 'Language and Information', '3'),
              course('INFO 4350', 'Conversations and Information', '3'),
              SPECIAL_TOPIC_INFO,
              course('CS 4740', 'Natural Language Processing', '4'),
            ],
          },
          {
            id: 'data-science-c',
            label: 'C. Big Data Ethics, Policy and Society',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 3200', 'Technology, Behavior and Society', '3'),
              course('INFO 4140', 'Law, Policy, and Politics of Cybersecurity', '3'),
              course('INFO 4145', 'Privacy and Security in the Data Economy', '3'),
              course('INFO 4200', 'Information Policy: Applied Research and Analysis', '3'),
              course('INFO 4240', 'Designing Technology for Social Impact', '4'),
              course('INFO 4250', 'Surveillance and Privacy', '3'),
              course('INFO 4260', 'Computing On Earth: Planetary Dimensions and Consequence of Computing', '3'),
              course('INFO 4390', 'Practical Principles for Designing Fair Algorithms', '3'),
              course('INFO 4561', 'Evaluation and Society', '3'),
              SPECIAL_TOPIC_INFO,
              course('ENGL 3778', 'Free Speech, Censorship, and the Age of Global Media', '4'),
              course('PUBPOL 3460', 'Culture, Law, and Politics of Information Policy', '3'),
            ],
          },
          {
            id: 'data-science-d',
            label: 'D. Data Communication',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 3312', 'Data Communication', '3'),
              course('INFO 4310', 'Interactive Information Visualization', '3'),
              course('COMM 3150', 'Organizational Communication: Theory and Practice', '3'),
              course('COMM 3189', "Taking America's Pulse: Creating and Conducting a National Opinion Poll", '3-4'),
              course('COMM 4860', 'Risk Communication', '3'),
              SPECIAL_TOPIC_COMM,
              course('SOC 3580', 'Big Data on the Social World', '3'),
            ],
          },
        ],
      },
    ],
  },
  'Digital Culture and Production': {
    name: 'Digital Culture and Production',
    summary:
      'Digital Culture and Production can be finished with either Option 1 (A + B + two C courses) or Option 2 (three A courses + one B course).',
    plans: [
      {
        id: 'digital-culture-option-1',
        label: 'Option 1',
        note: 'Option 1 requires one course each from A and B, plus two courses from C.',
        buckets: [
          {
            id: 'digital-culture-a',
            label: 'A. Digital Culture and History',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 2921', 'Inventing an Information Society', '3'),
              course('INFO 3200', 'Technology, Behavior and Society', '3'),
              course('INFO 4140', 'Law, Policy, and Politics of Cybersecurity', '3'),
              course('INFO 4260', 'Computing On Earth: Planetary Dimensions and Consequence of Computing', '3'),
              SPECIAL_TOPIC_INFO,
              course('STS 4040', 'Digital Due Process Clinic', '4'),
            ],
          },
          {
            id: 'digital-culture-b',
            label: 'B. Digital Production',
            ruleLabel: 'choose 1',
            minCount: 1,
            note: 'INFO 3152 must be taken under the INFO subject; CS 3152 does not count.',
            courseOptions: [
              course('INFO 2300', 'Server-Side Web Development', '4'),
              course('INFO 2310', 'Interactive Web Development', '4'),
              course('INFO 3152', 'Introduction to Computer Game Design', '4'),
              course('INFO 3300', 'Visual Data Analytics for the Web', '3'),
              course('INFO 4320', 'Introduction to Rapid Prototyping and Physical Computing', '4'),
              course('CS 4620', 'Introduction to Computer Graphics', '3'),
              course('CS 4758', 'Autonomous Mobile Robots', '3'),
            ],
          },
          {
            id: 'digital-culture-c',
            label: 'C. Media, Art, Design',
            ruleLabel: 'choose 2',
            minCount: 2,
            note: 'Any approved ARCH elective or option studio at the 3000 level or higher can also satisfy this area. INFO 4152 must be taken under the INFO subject; CS 4152 does not count.',
            courseOptions: [
              course('INFO 3450', 'Human-Computer Interaction Design', '3'),
              course('INFO 3660', 'History and Theory of Digital Art', '3'),
              course('INFO 4152', 'Advanced Topics in Computer Game Design', '3'),
              course('INFO 4240', 'Designing Technology for Social Impact', '4'),
              course('INFO 4400', 'Qualitative User Research and Design Methods', '3'),
              course('INFO 4420', 'Human Computer Interaction Studio', '4'),
              SPECIAL_TOPIC_INFO,
              course('ART 3705', 'Media Arts, Performance, and Sound: Sound', '4'),
              course('ARTH 4151', 'Topics in Media Arts', '3'),
              course('COML 3115', 'Video and New Media: Art, Theory, Politics', '3'),
            ],
          },
        ],
      },
      {
        id: 'digital-culture-option-2',
        label: 'Option 2',
        note: 'Option 2 requires three courses from A and one course from B.',
        buckets: [
          {
            id: 'digital-culture-option2-a',
            label: 'A. Digital Culture and History',
            ruleLabel: 'choose 3',
            minCount: 3,
            courseOptions: [
              course('INFO 2921', 'Inventing an Information Society', '3'),
              course('INFO 3200', 'Technology, Behavior and Society', '3'),
              course('INFO 4140', 'Law, Policy, and Politics of Cybersecurity', '3'),
              course('INFO 4260', 'Computing On Earth: Planetary Dimensions and Consequence of Computing', '3'),
              SPECIAL_TOPIC_INFO,
              course('STS 4040', 'Digital Due Process Clinic', '4'),
            ],
          },
          {
            id: 'digital-culture-option2-b',
            label: 'B. Digital Production',
            ruleLabel: 'choose 1',
            minCount: 1,
            note: 'INFO 3152 must be taken under the INFO subject; CS 3152 does not count.',
            courseOptions: [
              course('INFO 2300', 'Server-Side Web Development', '4'),
              course('INFO 2310', 'Interactive Web Development', '4'),
              course('INFO 3152', 'Introduction to Computer Game Design', '4'),
              course('INFO 3300', 'Visual Data Analytics for the Web', '3'),
              course('INFO 4320', 'Introduction to Rapid Prototyping and Physical Computing', '4'),
              course('CS 4620', 'Introduction to Computer Graphics', '3'),
              course('CS 4758', 'Autonomous Mobile Robots', '3'),
            ],
          },
        ],
      },
    ],
  },
  'Information Ethics, Law, and Policy': {
    name: 'Information Ethics, Law, and Policy',
    summary:
      'Information Ethics, Law, and Policy uses four one-course buckets spanning institutions, methods, cases, and technical domains.',
    plans: [
      {
        id: 'ielp',
        label: 'Information Ethics, Law, and Policy requirements',
        buckets: [
          {
            id: 'ielp-a',
            label: 'A. Frameworks and Institutions',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 4113', 'Technology and Law Colloquium', '3'),
              course('INFO 4140', 'Law, Policy, and Politics of Cybersecurity', '3'),
              course('INFO 4200', 'Information Policy: Applied Research and Analysis', '3'),
              course('INFO 4250', 'Surveillance and Privacy', '3'),
              course('INFO 4301', 'Ethics in New Media, Technology, and Communication', '3'),
              SPECIAL_TOPIC_INFO,
              course('HADM 4890', 'The Law of the Internet and E-Commerce', '3'),
              course('PUBPOL 3460', 'Culture, Law, and Politics of Information Policy', '3'),
            ],
          },
          {
            id: 'ielp-b',
            label: 'B. Methods and Analysis',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 2921', 'Inventing an Information Society', '3'),
              course('INFO 4240', 'Designing Technology for Social Impact', '4'),
              SPECIAL_TOPIC_INFO,
              course('PUBPOL 2300', 'Introduction to Policy Analysis', '4'),
              course('PUBPOL 2301', 'Introduction to Public Policy', '4'),
            ],
          },
          {
            id: 'ielp-c',
            label: 'C. Cases/Topics',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              SPECIAL_TOPIC_COMM,
              course('INFO 3200', 'Technology, Behavior and Society', '3'),
              course('INFO 4145', 'Privacy and Security in the Data Economy', '3'),
              course('INFO 4260', 'Computing On Earth: Planetary Dimensions and Consequence of Computing', '3'),
              course('INFO 4390', 'Practical Principles for Designing Fair Algorithms', '3'),
              course('INFO 4561', 'Evaluation and Society', '3'),
              course('STS 4040', 'Digital Due Process Clinic', '4'),
            ],
          },
          {
            id: 'ielp-d',
            label: 'D. Tools and Technical Domains',
            ruleLabel: 'choose 1',
            minCount: 1,
            note: 'Students may petition to use another upper-level technical INFO course relevant to ethics, law, and policy.',
            courseOptions: [
              course('INFO 3300', 'Visual Data Analytics for the Web', '3'),
              course('INFO 3350', 'Text Mining History and Literature', '3'),
              course('INFO 3370', 'Studying Social Inequality Using Data Science', '3'),
              course('INFO 4100', 'Learning Analytics', '3'),
              course('INFO 4120', 'Ubiquitous Computing', '3'),
              course('INFO 4300', 'Language and Information', '3'),
              course('INFO 4350', 'Conversations and Information', '3'),
            ],
          },
        ],
      },
    ],
  },
  'Interactive Technologies': {
    name: 'Interactive Technologies',
    summary:
      'Interactive Technologies requires CS 2110 plus one course each in building, software/data work, and application domains.',
    plans: [
      {
        id: 'interactive-technologies',
        label: 'Interactive Technologies requirements',
        buckets: [
          {
            id: 'interactive-required',
            label: 'Required Course',
            ruleLabel: 'fulfill all',
            minCount: 1,
            courseOptions: [course('CS 2110', 'Object-Oriented Programming and Data Structures', '4')],
          },
          {
            id: 'interactive-a',
            label: 'A. Building (with Hardware)',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 4120', 'Ubiquitous Computing', '3'),
              course('INFO 4320', 'Introduction to Rapid Prototyping and Physical Computing', '4'),
              course('CS 4758', 'Autonomous Mobile Robots', '3'),
            ],
          },
          {
            id: 'interactive-b',
            label: 'B. Working with Data/Software',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 3300', 'Visual Data Analytics for the Web', '3'),
              course('INFO 4340', 'App Design and Prototyping', '3'),
              course('INFO 4555', 'Business Intelligence Systems', '4'),
              course('CS 3780', 'Introduction to Machine Learning', '4'),
              course('CS 4620', 'Introduction to Computer Graphics', '3'),
              course('CS 5150', 'Software Engineering', '4'),
              course('ORIE 3120', 'Practical Tools for Operations Research, Machine Learning and Data Science', '4'),
              course('ORIE 3741', 'Learning with Big Messy Data', '4'),
              course('ORIE 4740', 'Statistical Data Mining I', '4'),
              course('STSCI 3740', 'Data Mining and Machine Learning', '4'),
            ],
          },
          {
            id: 'interactive-c',
            label: 'C. Context/Application Domains',
            ruleLabel: 'choose 1',
            minCount: 1,
            note: 'INFO 4152 must be taken under the INFO subject; CS 4152 does not count.',
            courseOptions: [
              course('INFO 4152', 'Advanced Topics in Computer Game Design', '3'),
              course('INFO 4310', 'Interactive Information Visualization', '3'),
              course('INFO 4410', 'Re-Designing Robots', '3'),
              course('INFO 4430', 'Teams and Technology', '3'),
              course('INFO 4505', 'Computing and Global Development', '3'),
              SPECIAL_TOPIC_INFO,
            ],
          },
        ],
      },
    ],
  },
  'Networks, Crowds, and Markets': {
    name: 'Networks, Crowds, and Markets',
    summary:
      'Networks, Crowds, and Markets asks for two modeling courses, one data course, and one policy/values course.',
    plans: [
      {
        id: 'networks-crowds-markets',
        label: 'Networks, Crowds, and Markets requirements',
        buckets: [
          {
            id: 'ncm-a',
            label: 'A. Models',
            ruleLabel: 'choose 2',
            minCount: 2,
            courseOptions: [
              course('INFO 4220', 'Networks II: Market Design', '3'),
              course('INFO 4360', 'Communication Networks and Social Capital', '3'),
              SPECIAL_TOPIC_INFO,
              course('COMM 3150', 'Organizational Communication: Theory and Practice', '3'),
              course('ECON 4020', 'Game Theory I', '3'),
              course('ECON 4610', 'Industrial Organization I', '3'),
              course('ECON 4660', 'Behavioral Economics', '4'),
              course('ORIE 4350', 'Introduction to Game Theory', '4'),
              course('SOC 3080', 'Social Networks and Power', '3'),
            ],
          },
          {
            id: 'ncm-b',
            label: 'B. Data',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 3300', 'Visual Data Analytics for the Web', '3'),
              course('INFO 3950', 'Data Analytics for Information Science', '3'),
              course('INFO 4300', 'Language and Information', '3'),
              course('INFO 4350', 'Conversations and Information', '3'),
              SPECIAL_TOPIC_INFO,
              course('CS 3780', 'Introduction to Machine Learning', '4'),
              course('CS 4740', 'Natural Language Processing', '4'),
              course('ECON 3120', 'Applied Econometrics', '4'),
              course('ECON 3140', 'Econometrics', '4'),
            ],
          },
          {
            id: 'ncm-c',
            label: 'C. Policy/Values',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 4140', 'Law, Policy, and Politics of Cybersecurity', '3'),
              course('INFO 4145', 'Privacy and Security in the Data Economy', '3'),
              course('INFO 4200', 'Information Policy: Applied Research and Analysis', '3'),
              course('INFO 4240', 'Designing Technology for Social Impact', '4'),
              course('INFO 4250', 'Surveillance and Privacy', '3'),
              SPECIAL_TOPIC_INFO,
              SPECIAL_TOPIC_COMM,
              course('PUBPOL 3460', 'Culture, Law, and Politics of Information Policy', '3'),
            ],
          },
        ],
      },
    ],
  },
  'UX (User Experience)': {
    name: 'UX (User Experience)',
    summary:
      'UX (User Experience) uses four one-course buckets focused on design, context, users, and technology.',
    plans: [
      {
        id: 'ux',
        label: 'UX (User Experience) requirements',
        buckets: [
          {
            id: 'ux-a',
            label: 'A. Core Principles of Design',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 3450', 'Human-Computer Interaction Design', '3'),
              course('INFO 4410', 'Re-Designing Robots', '3'),
              course('INFO 4400', 'Qualitative User Research and Design Methods', '3'),
              SPECIAL_TOPIC_INFO,
            ],
          },
          {
            id: 'ux-b',
            label: 'B. Design in Context',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 2921', 'Inventing an Information Society', '3'),
              course('INFO 4240', 'Designing Technology for Social Impact', '4'),
              course('INFO 4420', 'Human Computer Interaction Studio', '4'),
              course('INFO 4505', 'Computing and Global Development', '3'),
              SPECIAL_TOPIC_INFO,
            ],
          },
          {
            id: 'ux-c',
            label: 'C. Knowing the User',
            ruleLabel: 'choose 1',
            minCount: 1,
            courseOptions: [
              course('INFO 4125', 'Project Management', '3'),
              course('INFO 4430', 'Teams and Technology', '3'),
              course('INFO 4450', 'Computer-Mediated Communication', '3'),
              course('INFO 4490', 'Social Behavior and Technology', '3'),
              course('COMM 4380', 'Communication in Virtual Worlds', '3'),
              course('PSYCH 3420', 'Human Perception: Application to Computer Graphics, Art, and Visual Display', '3'),
            ],
          },
          {
            id: 'ux-d',
            label: 'D. Knowing the Technology',
            ruleLabel: 'choose 1',
            minCount: 1,
            note: 'INFO 3152 and INFO 4152 must be taken under the INFO subject; CS 3152 and CS 4152 do not count.',
            courseOptions: [
              course('INFO 3152', 'Introduction to Computer Game Design', '4'),
              course('INFO 4152', 'Advanced Topics in Computer Game Design', '3'),
              course('INFO 4310', 'Interactive Information Visualization', '3'),
              course('INFO 4320', 'Introduction to Rapid Prototyping and Physical Computing', '4'),
              course('INFO 4340', 'App Design and Prototyping', '3'),
              course('CS 5150', 'Software Engineering', '4'),
            ],
          },
        ],
      },
    ],
  },
};

export const IS_APPROVED_ELECTIVE_OPTIONS = [
  course('INFO 3000+', 'Any approved INFO course at the 3000 level or higher', '3+'),
  course('INFO 2300', 'Server-Side Web Development', '4'),
  course('INFO 2310', 'Interactive Web Development', '4'),
  course('CS 2110', 'Object-Oriented Programming and Data Structures', '4'),
  course('CS 3110', 'Data Structures and Functional Programming', '4'),
  course('CS 3410', 'Computer System Organization and Programming', '4'),
] as const satisfies readonly RequirementCourseOption[];

export const IS_APPROVED_ELECTIVE_NOTE =
  'Approved electives can come from INFO 3000-level or higher courses, plus INFO 2300 or INFO 2310 (but not both), CS 2110, CS 3110, and CS 3410. INFO 4910, INFO 4997, and INFO 4998 do not count, and only one semester of INFO 4900 can be applied.';
