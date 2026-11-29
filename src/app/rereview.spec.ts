import { rereviewTitle } from './rereview';

describe('rereviewTitle', () => {
  it('starts at (Re-Review), then numbers from #2', () => {
    expect(rereviewTitle('Snow', ['Snow'])).toBe('Snow (Re-Review)');
    expect(rereviewTitle('Snow', ['Snow', 'Snow (Re-Review)'])).toBe('Snow (Re-Review #2)');
    expect(rereviewTitle('Snow', ['Snow', 'Snow (Re-Review)', 'Snow (Re-Review #2)'])).toBe('Snow (Re-Review #3)');
  });

  it('takes the first one free', () => {
    expect(rereviewTitle('Snow', ['Snow (Re-Review #2)'])).toBe('Snow (Re-Review)');
  });
});
