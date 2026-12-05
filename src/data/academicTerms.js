export const ACADEMIC_TERM_LABELS = {
  S1: 'Semester 1',
  S2: 'Semester 2',
  FULL_YEAR: 'Full Year',
};

export function getAcademicTermLabel(term) {
  return ACADEMIC_TERM_LABELS[term] || ACADEMIC_TERM_LABELS.FULL_YEAR;
}
