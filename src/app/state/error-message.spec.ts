import { describe, expect, it } from 'vitest';
import { ApiError, ApiErrorKind } from '../api/api.errors';
import { ErrorMessages, messageFor } from './error-message';

const error = (kind: ApiErrorKind, detail: string | null = null): ApiError => ({ kind, detail });

const messages: ErrorMessages = {
  invalid: 'Check the details.',
  conflict: 'Already taken.',
  fallback: 'Something went wrong.',
};

describe('messageFor', () => {
  it("uses the server's own explanation of an invalid request", () => {
    expect(messageFor(error('invalid', 'Title is too long'), messages)).toBe('Title is too long');
  });

  // An empty explanation is no explanation: showing a blank error would leave the
  // person with nothing to act on, so the context's own words stand in.
  it('falls back to the context message when the explanation is empty', () => {
    expect(messageFor(error('invalid', ''), messages)).toBe('Check the details.');
    expect(messageFor(error('invalid', null), messages)).toBe('Check the details.');
  });

  it("uses the fallback when the context has no message for the error's kind", () => {
    expect(messageFor(error('invalid', ''), { fallback: 'Nope.' })).toBe('Nope.');
    expect(messageFor(error('unauthorized'), messages)).toBe('Something went wrong.');
  });

  it('picks the message for the kind', () => {
    expect(messageFor(error('conflict'), messages)).toBe('Already taken.');
  });

  it('says the server is unreachable when offline, unless the context says otherwise', () => {
    expect(messageFor(error('offline'), messages)).toBe('Cannot reach the server. Is it running?');
    expect(messageFor(error('offline'), { ...messages, offline: 'Offline.' })).toBe('Offline.');
  });

  it('uses the fallback for anything that is not an API error', () => {
    expect(messageFor(null, messages)).toBe('Something went wrong.');
    expect(messageFor(new Error('boom'), messages)).toBe('Something went wrong.');
  });
});
