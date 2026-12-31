import { queryParams } from './http-helpers';
import { atLeast } from './role-helpers';

describe('queryParams', () => {
  it('keeps what is set, zero and empty text included, and leaves out what is not', () => {
    expect(queryParams({ period: null, client_code: 'C100', offset: 0, note: '' })).toEqual({ client_code: 'C100', offset: 0, note: '' });
    expect(queryParams({ period: null })).toEqual({});
  });
});

describe('atLeast', () => {
  it.each([
    ['viewer', 'viewer', true],
    ['viewer', 'operator', false],
    ['operator', 'operator', true],
    ['operator', 'admin', false],
    ['admin', 'operator', true],
  ] as const)('a %s is at least a %s: %s', (role, needed, expected) => {
    expect(atLeast(role, needed)).toBe(expected);
  });

  it('is false when nobody is signed in', () => {
    expect(atLeast(undefined, 'viewer')).toBe(false);
  });
});
