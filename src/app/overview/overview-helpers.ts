const UPLOAD_STATUSES: readonly string[] = ['FOLDER_MISSING', 'PENDING_UPLOAD', 'IN_QUEUE', 'NEEDS_REVIEW', 'READY_FOR_STEP3'];
const FILING_STATUSES: readonly string[] = [
  'PENDING',
  'OVERDUE',
  'FILED_ON_TIME',
  'FILED_LATE',
  'READY_CLIENT_APPROVED',
  'READY_SNAPSHOT_FROZEN',
  'OPTIONAL',
  'PAY_IF_DUE',
];

/** Whether the texts have words for this upload status code. */
export function isUploadStatus(code: string): boolean {
  return UPLOAD_STATUSES.includes(code);
}

/** Whether the texts have words for this filing status code. */
export function isFilingStatus(code: string): boolean {
  return FILING_STATUSES.includes(code);
}

/** ``FILED_ON_TIME`` as ``Filed on time``: a status code the texts do not know yet (the API may add some). */
export function humanize(code: string): string {
  const words = code.replaceAll('_', ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
