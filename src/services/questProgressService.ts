// Per-character quest progress: ticked guide items/steps and completed quests (localStorage).
// With no character selected, keys have no suffix (so ticks made before characters were tracked still count).

const CHECKS_PREFIX = 'rs3_quest_checks_v1:';
const DONE_KEY = 'rs3_quests_done_v1';

const charPart = (character?: string | null) => (character ? `${character}|` : '');

export function loadChecks(page: string, character?: string | null): Set<number> {
  const key = CHECKS_PREFIX + charPart(character) + page;
  // Ticks saved before they were tracked per character move to the first character that opens the guide.
  const legacy = CHECKS_PREFIX + page;
  if (character && localStorage.getItem(key) === null && localStorage.getItem(legacy) !== null) {
    localStorage.setItem(key, localStorage.getItem(legacy)!);
    localStorage.removeItem(legacy);
  }
  try { return new Set(JSON.parse(localStorage.getItem(key) ?? '[]') as number[]); }
  catch { return new Set(); }
}

export function saveChecks(page: string, checks: Set<number>, character?: string | null) {
  const key = CHECKS_PREFIX + charPart(character) + page;
  if (checks.size) localStorage.setItem(key, JSON.stringify([...checks]));
  else localStorage.removeItem(key);
}

const doneKey = (character?: string | null) => (character ? `${DONE_KEY}:${character}` : DONE_KEY);

/** Completed quests, by wiki page name (or quest name when there's no page). */
export function loadDone(character?: string | null): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(doneKey(character)) ?? '[]') as string[]); }
  catch { return new Set(); }
}

export function setQuestDone(page: string, done: boolean, character?: string | null): Set<string> {
  const all = loadDone(character);
  if (done) all.add(page); else all.delete(page);
  localStorage.setItem(doneKey(character), JSON.stringify([...all]));
  window.dispatchEvent(new CustomEvent('rs3-quests-done-changed'));
  return all;
}
