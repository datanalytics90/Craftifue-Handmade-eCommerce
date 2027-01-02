const TONE: Record<string, string> = {
  DELIVERED: 'good', COMPLETED: 'good', APPROVED: 'good', PAID: 'good',
  PENDING: 'warn', PENDING_PAYMENT: 'warn', REQUESTED: 'warn',
  CANCELLED: 'bad', REJECTED: 'bad', RETURNED: 'bad', FAILED: 'bad',
};

/** A status in words, tinted by what it means. */
export default function Status({ value }: { value: string }) {
  return <span className={`status ${TONE[value] ?? ''}`}>{value.replaceAll('_', ' ').toLowerCase()}</span>;
}
