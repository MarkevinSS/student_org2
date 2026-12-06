export const DEFAULT_EVALUATION_QUESTIONS = {
  program: [
    'The stated event objectives and agenda were clearly defined and achieved.',
    'The topics discussed were relevant, educational, and professionally valuable.',
    'The activities, breakout exercises, and workshops kept attendees actively engaged.',
    'Time management, program pacing, and session transitions were well handled.'
  ],
  speakers: [
    'The speakers demonstrated deep subject matter expertise and mastery.',
    'The presentation style was engaging, clear, and easy to follow.',
    'The speakers were open to questions and addressed participant inquiries effectively.'
  ],
  logistics: [
    'The pre-event registration, QR check-in, and communications were prompt and seamless.',
    'The physical venue (or virtual streaming platform) had excellent audio-visual clarity and comfort.',
    'The student organization officers and ushers were welcoming, accommodating, and organized.'
  ]
};

export const EVALUATION_RATING_PATHS = {
  program: ['objectives', 'relevance', 'activityEngagement', 'timeManagement'],
  speakers: ['mastery', 'delivery', 'qaHandling'],
  logistics: ['registration', 'venueAudioVisual', 'committeeHelpfulness']
};

export const DEFAULT_EVALUATION_SECTION_NAMES = {
  program: 'Section 1: Event Program & Objectives',
  speakers: 'Section 2: Resource Speakers & Facilitators',
  logistics: 'Section 3: Venue, Platform & Organization Logistics'
};

export function normalizeEvaluationQuestions(value) {
  const source = Array.isArray(value) ? { eventSpecific: value } : (value || {});
  const oldExtraQuestions = Array.isArray(source.eventSpecific) ? source.eventSpecific : [];
  const sectionQuestions = Array.isArray(source.customSections)
    ? source.customSections.flatMap(section => section?.questions || [])
    : [];
  return {
    sectionNames: Object.fromEntries(Object.entries(DEFAULT_EVALUATION_SECTION_NAMES).map(([section, name]) => [
      section,
      typeof source.sectionNames?.[section] === 'string' && source.sectionNames[section].trim()
        ? source.sectionNames[section]
        : name
    ])),
    program: DEFAULT_EVALUATION_QUESTIONS.program.map((question, index) => source.program?.[index] ?? question),
    speakers: DEFAULT_EVALUATION_QUESTIONS.speakers.map((question, index) => source.speakers?.[index] ?? question),
    logistics: DEFAULT_EVALUATION_QUESTIONS.logistics.map((question, index) => source.logistics?.[index] ?? question),
    eventSpecific: [...oldExtraQuestions, ...sectionQuestions].map(question =>
      typeof question === 'string' ? question : question?.label || ''
    ).filter(Boolean)
  };
}

export function getEventRatingQuestions(value) {
  return normalizeEvaluationQuestions(value).eventSpecific;
}
