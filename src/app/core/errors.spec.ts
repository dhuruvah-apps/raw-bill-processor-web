import { HttpErrorResponse } from '@angular/common/http';

import { codeOf, describe as describeError, GENERIC_ERROR } from './errors';

describe('error text', () => {
  const failure = (status: number, error: unknown) => new HttpErrorResponse({ status, error });

  it.each([
    [
      'plain text',
      failure(409, { detail: 'A background job is running.' }),
      'A background job is running.',
    ],
    [
      'a message',
      failure(409, { detail: { code: 'x', message: 'Nothing to send.' } }),
      'Nothing to send.',
    ],
    [
      'a setting problem',
      failure(422, { detail: { setting: 'due_day_gstr3b', reason: 'must be between 1 and 28' } }),
      'must be between 1 and 28',
    ],
    [
      'field problems',
      failure(422, { detail: [{ msg: 'Field required' }, { msg: 'Too short' }] }),
      'Field required Too short',
    ],
    ['no detail', failure(500, null), GENERIC_ERROR],
    ['an unreachable server', failure(0, null), 'The server could not be reached.'],
    ['something that is not an HTTP error', new Error('x'), GENERIC_ERROR],
  ])('gives the reason for %s', (_name, error, expected) => {
    expect(describeError(error)).toBe(expected);
  });

  it('reads the code the API puts in a detail', () => {
    expect(codeOf(failure(409, { detail: { code: 'notice_exists', message: 'x' } }))).toBe(
      'notice_exists',
    );
    expect(codeOf(failure(409, { detail: 'text' }))).toBeNull();
    expect(codeOf(new Error('x'))).toBeNull();
  });
});
