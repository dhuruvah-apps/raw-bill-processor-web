import { Pipe, type PipeTransform } from '@angular/core';

import { shortDate } from './format-helpers';

const RUPEES = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** An amount in rupees the way an Indian accountant reads it: 1,23,456.00. */
@Pipe({ name: 'rupees' })
export class RupeesPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return value === null || value === undefined ? '' : RUPEES.format(value);
  }
}

@Pipe({ name: 'shortDate' })
export class ShortDatePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return value ? shortDate(value) : '';
  }
}
