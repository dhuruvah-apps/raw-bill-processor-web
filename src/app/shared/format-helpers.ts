/** ``2026-11-05`` as ``05-11-2026``; anything else (an empty date, a date the bill gave in another form) as it is. */
export function shortDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : value;
}
