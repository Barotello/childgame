/**
 * Pure screen-time bookkeeping so the break reminder cannot be dodged by
 * backgrounding or restarting the app.
 */
export const BREAK_DURATION_MS = 2 * 60_000;
/** Being away this long counts as a real break and resets play time. */
export const AWAY_RESET_MS = 10 * 60_000;
/** Longest gap a single tick may add (guards against clock jumps / suspended timers). */
const MAX_TICK_MS = 60_000;

export type ScreenTimeState = {
  /** Play time accumulated since the last break. */
  activeMs: number;
  /** Epoch ms until which the break screen must stay; 0 when not on a break. */
  breakUntil: number;
  /** Last time the app was seen active. */
  lastSeenAt: number;
};

export const EMPTY_SCREEN_TIME: ScreenTimeState = { activeMs: 0, breakUntil: 0, lastSeenAt: 0 };

export function isOnBreak(state: ScreenTimeState, now: number): boolean {
  return state.breakUntil > now;
}

/** Called when the app (re)opens or returns to the foreground. */
export function resumeSession(state: ScreenTimeState, now: number): ScreenTimeState {
  if (isOnBreak(state, now)) return { ...state, lastSeenAt: now };
  const awayLongEnough = state.lastSeenAt > 0 && now - state.lastSeenAt >= AWAY_RESET_MS;
  return {
    activeMs: awayLongEnough ? 0 : state.activeMs,
    breakUntil: 0,
    lastSeenAt: now,
  };
}

/** Adds play time since the last tick and starts a break once the limit is hit. */
export function tickSession(
  state: ScreenTimeState,
  now: number,
  limitMs: number,
): { state: ScreenTimeState; startedBreak: boolean } {
  if (isOnBreak(state, now)) return { state: { ...state, lastSeenAt: now }, startedBreak: false };

  const elapsed = Math.max(0, Math.min(MAX_TICK_MS, now - (state.lastSeenAt || now)));
  const activeMs = state.activeMs + elapsed;
  if (activeMs >= limitMs) {
    return {
      state: { activeMs: 0, breakUntil: now + BREAK_DURATION_MS, lastSeenAt: now },
      startedBreak: true,
    };
  }
  return { state: { ...state, activeMs, lastSeenAt: now }, startedBreak: false };
}

/** Ends the break early (parent override) or after it has run out. */
export function finishBreak(state: ScreenTimeState, now: number): ScreenTimeState {
  return { activeMs: 0, breakUntil: 0, lastSeenAt: now };
}
