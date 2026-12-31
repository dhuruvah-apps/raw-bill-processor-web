import { RupeesPipe, ShortDatePipe } from './format';
import { shortDate } from './format-helpers';

describe('rupees', () => {
  const pipe = new RupeesPipe();

  it.each([
    [0, '0.00'],
    [999.5, '999.50'],
    [123456.789, '1,23,456.79'],
    [12345678, '1,23,45,678.00'],
    [-2500, '-2,500.00'],
  ])('shows %s as %s', (value, expected) => {
    expect(pipe.transform(value)).toBe(expected);
  });

  it('shows nothing for a missing amount', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
  });
});

describe('short dates', () => {
  it.each([
    ['2026-11-05', '05-11-2026'],
    ['', ''],
    ['5 Nov 2026', '5 Nov 2026'],
    ['2026-11-5', '2026-11-5'],
  ])('shows %j as %j', (value, expected) => {
    expect(shortDate(value)).toBe(expected);
    expect(new ShortDatePipe().transform(value)).toBe(expected);
  });
});
