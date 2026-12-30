import { Pipe, type PipeTransform } from '@angular/core';

const RUPEES = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** An amount in rupees the way an Indian accountant reads it: 1,23,456.00. */
@Pipe({ name: 'rupees' })
export class RupeesPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return value === null || value === undefined ? '' : RUPEES.format(value);
  }
}

/** ``2026-11-05`` as ``05-11-2026``; anything else (an empty date, a date the bill gave in another form) as it is. */
export function shortDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : value;
}

@Pipe({ name: 'shortDate' })
export class ShortDatePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return value ? shortDate(value) : '';
  }
}
