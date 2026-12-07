import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AWAY_RESET_MS,
  BREAK_DURATION_MS,
  EMPTY_SCREEN_TIME,
  finishBreak,
  isOnBreak,
  resumeSession,
  tickSession,
} from './screenTime';

const LIMIT = 20 * 60_000;

test('play time accumulates across ticks and triggers a break at the limit', () => {
  const start = 1_700_000_000_000;
  let state = resumeSession(EMPTY_SCREEN_TIME, start);
  let now = start;
  let started = false;
  while (!started && now < start + LIMIT + 60_000) {
    now += 5_000;
    const result = tickSession(state, now, LIMIT);
    state = result.state;
    started = result.startedBreak;
  }
  assert.equal(started, true);
  assert.equal(now - start, LIMIT);
  assert.equal(isOnBreak(state, now), true);
  assert.equal(state.breakUntil, now + BREAK_DURATION_MS);
});

test('a short trip to the background does not reset play time', () => {
  const playing = { activeMs: 10 * 60_000, breakUntil: 0, lastSeenAt: 1_000_000 };
  const back = resumeSession(playing, 1_000_000 + 60_000);
  assert.equal(back.activeMs, playing.activeMs);
});

test('being away long enough counts as a break', () => {
  const playing = { activeMs: 10 * 60_000, breakUntil: 0, lastSeenAt: 1_000_000 };
  assert.equal(resumeSession(playing, 1_000_000 + AWAY_RESET_MS).activeMs, 0);
});

test('restarting the app during a break keeps the break', () => {
  const onBreak = { activeMs: 0, breakUntil: 5_000_000, lastSeenAt: 4_900_000 };
  const resumed = resumeSession(onBreak, 4_950_000);
  assert.equal(isOnBreak(resumed, 4_950_000), true);
  assert.equal(tickSession(resumed, 4_960_000, LIMIT).state.activeMs, 0);
});

test('a suspended timer cannot add hours of play time in one tick', () => {
  const state = { activeMs: 0, breakUntil: 0, lastSeenAt: 0 };
  assert.equal(tickSession({ ...state, lastSeenAt: 1 }, 3 * 3_600_000, LIMIT).state.activeMs, 60_000);
});

test('finishing a break starts a fresh session', () => {
  const done = finishBreak({ activeMs: 0, breakUntil: 9_000, lastSeenAt: 1 }, 5_000);
  assert.deepEqual(done, { activeMs: 0, breakUntil: 0, lastSeenAt: 5_000 });
});
