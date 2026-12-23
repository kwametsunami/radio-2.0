const RECONNECT_DELAYS = [1000, 3000] as const;

export const STABLE_PLAYBACK_THRESHOLD = 30000;

export function getReconnectDelay(completedRounds: number): number | null {
  if (!Number.isInteger(completedRounds) || completedRounds < 0) {
    return null;
  }

  return RECONNECT_DELAYS[completedRounds] ?? null;
}

export function getRecoveryRound(
  currentRound: number,
  continuousPlaybackMs: number,
): number {
  return continuousPlaybackMs >= STABLE_PLAYBACK_THRESHOLD ? 0 : currentRound;
}

export function prioritizeLastWorkingAttempt<T>(
  attempts: T[],
  index: number,
): T[] {
  if (index < 0 || index >= attempts.length) {
    return [...attempts];
  }

  return [
    attempts[index],
    ...attempts.filter((_, attemptIndex) => attemptIndex !== index),
  ];
}
