export function formatTeamAccountName(person, { includeHonorific = true } = {}) {
  const firstName = person?.firstName?.trim() || '';
  const surname = person?.surname?.trim() || '';
  const displayName = [firstName, surname].filter(Boolean).join(' ');

  if (!displayName) {
    return person?.name?.trim() || person?.fullName?.trim() || '';
  }

  const honorific = includeHonorific
    ? person?.honorificTitle?.trim() || ''
    : '';
  return [honorific, displayName].filter(Boolean).join(' ');
}
