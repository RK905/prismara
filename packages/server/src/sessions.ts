/**
 * One live session per character. A room keeps a character's bag, shards and progress in memory
 * and writes them back as a whole, so the same character in two rooms would let the later save
 * undo whatever the other one spent or lost. Every join claims the character first: the session
 * that holds it is told to leave, and the new one waits for its last save before reading anything.
 *
 * This lives in the process. A second game process needs the same claim kept in Redis.
 */

interface Session {
  /** Ask whoever holds the character to leave. */
  kick: () => void;
  /** Settles when that session has saved and let go. */
  done: Promise<void>;
  release: () => void;
  /** False until the room has the player; a session that never got that far has nothing to save. */
  joined: boolean;
}

const held = new Map<string, Session>();
const WAIT_MS = 6000;

export interface Claim {
  joined(): void;
  release(): void;
}

/** Take the character for a new session. Rejects if the old session will not let go in time. */
export async function claimCharacter(characterId: string, kick: () => void): Promise<Claim> {
  const prev = held.get(characterId);
  let release!: () => void;
  const done = new Promise<void>((r) => (release = r));
  const mine: Session = { kick, done, release, joined: false };
  // taken at once, before any waiting, so two joins racing each other queue up instead of both getting in
  held.set(characterId, mine);
  const claim: Claim = {
    joined: () => void (mine.joined = true),
    release: () => {
      if (held.get(characterId) === mine) held.delete(characterId);
      release();
    },
  };
  if (!prev) return claim;

  prev.kick();
  let timer: NodeJS.Timeout | undefined;
  const timedOut = await Promise.race([
    prev.done.then(() => false),
    new Promise<boolean>((r) => (timer = setTimeout(() => r(true), WAIT_MS))),
  ]);
  clearTimeout(timer);
  if (timedOut && prev.joined) {
    // still saving somewhere: reading now could hand out a stale copy
    claim.release();
    throw new Error("Your last session is still saving. Try again in a moment.");
  }
  return claim;
}
