export interface PriorCreditOption {
  id: string;
  label: string;
  effectLabel: string;
  note: string;
  credits: number;
  fwsOffset: number;
  peOffset: number;
}

export interface PeRecommendation {
  id: string;
  code: string;
  title: string;
  when: 'always' | 'pe_open';
  note: string;
}

export const PRIOR_CREDIT_OPTIONS: PriorCreditOption[] = [
  {
    id: 'AP_ENGLISH_5',
    label: 'AP English score of 5',
    effectLabel: '+3 credits and 1 writing slot',
    note: 'Use this if Cornell already granted the A&S writing credit tied to AP English.',
    credits: 3,
    fwsOffset: 1,
    peOffset: 0,
  },
  {
    id: 'TRANSFER_FWS_APPROVED',
    label: 'Approved transfer FWS',
    effectLabel: '+1 writing slot',
    note: 'Use this only after Cornell has approved a transfer course to count toward FWS.',
    credits: 0,
    fwsOffset: 1,
    peOffset: 0,
  },
  {
    id: 'VARSITY_PE',
    label: 'Varsity athletics PE credit',
    effectLabel: '+1 PE class',
    note: 'Helpful if Cornell awarded PE credit through varsity participation.',
    credits: 0,
    fwsOffset: 0,
    peOffset: 1,
  },
  {
    id: 'MARCHING_BAND_PE',
    label: 'Marching band PE credit',
    effectLabel: '+1 PE class',
    note: 'Use this if Cornell awarded one PE credit for marching band participation.',
    credits: 0,
    fwsOffset: 0,
    peOffset: 1,
  },
  {
    id: 'TRANSFER_PE',
    label: 'Approved transfer PE credit',
    effectLabel: '+1 PE class',
    note: 'Track this only if you have an approved PE transfer credit on your record.',
    credits: 0,
    fwsOffset: 0,
    peOffset: 1,
  },
];

export const PRIOR_CREDIT_LABELS = Object.fromEntries(
  PRIOR_CREDIT_OPTIONS.map((option) => [option.id, option.label]),
);

export const PE_RECOMMENDATIONS: PeRecommendation[] = [
  {
    id: 'PE1100',
    code: 'PE 1100',
    title: 'Beginning Swimming',
    when: 'always',
    note: 'A standard PE option if you want a swimming-based class in the mix.',
  },
  {
    id: 'PE1261',
    code: 'PE 1261',
    title: 'Fitness and Conditioning',
    when: 'pe_open',
    note: 'A practical, low-friction PE pick.',
  },
  {
    id: 'PE1609',
    code: 'PE 1609',
    title: 'Geocaching',
    when: 'pe_open',
    note: 'A more playful PE option if you want something outdoors and lighter-feeling.',
  },
];
