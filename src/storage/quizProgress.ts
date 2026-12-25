import {
  isQuizAnswerCorrect, parseQuizStats, questionById, QUIZ_LENGTH, QUIZ_STORAGE_KEY,
  type QuizGame, type QuizStats,
} from '../utils/uletayQuiz';

type QuizStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
};

// A round is local to this device. Never resume with a missing question,
// a different set of choices, or an already completed result.
function validRound(value: unknown): value is QuizGame {
  if (!value || typeof value !== 'object') return false;
  const game = value as QuizGame;
  if (!['playing', 'checking', 'revealed'].includes(game.status) ||
      !Number.isInteger(game.index) || game.index < 0 || game.index >= QUIZ_LENGTH ||
      !Array.isArray(game.deck) || game.deck.length !== QUIZ_LENGTH ||
      !game.deck.every((slot, i) => slot && questionById.get(slot.id)?.difficulty === 1 + Math.floor(i / 4) &&
        Array.isArray(slot.order) && slot.order.length === 4 && [0, 1, 2, 3].every(n => slot.order.includes(n))) ||
      new Set(game.deck.map(slot => slot.id)).size !== QUIZ_LENGTH) return false;
  const { used, hidden, selected, seen, index } = game;
  if (!used || typeof used.fifty !== 'boolean' || typeof used.clue !== 'boolean' || typeof used.swap !== 'boolean' ||
      typeof game.clueShown !== 'boolean' || (game.clueShown && !used.clue) ||
      !Array.isArray(seen) || seen.length !== index + 1 + Number(used.swap) ||
      !seen.every(id => questionById.has(id)) || !game.deck.slice(0, index + 1).every(slot => seen.includes(slot.id))) return false;
  const order = game.deck[index].order;
  if (!Array.isArray(hidden) || (hidden.length !== 0 && (!used.fifty || hidden.length !== 2)) ||
      new Set(hidden).size !== hidden.length || !hidden.every(n => Number.isInteger(n) && order[n] > 0)) return false;
  if (selected === null ? game.status !== 'playing' : !Number.isInteger(selected) || !order.includes(selected) || hidden.includes(selected)) return false;
  return game.correct === index + Number(game.status === 'revealed' && isQuizAnswerCorrect(game));
}

function readRound(raw: string | null) {
  try {
    const round: unknown = raw ? JSON.parse(raw).round : null;
    return validRound(round) ? round : null;
  } catch {
    return null;
  }
}

export function createQuizProgressStore(storage: QuizStorage) {
  // Serialize transitions across unmounts. Saving the result and retiring the
  // round in one write also keeps old stats-only saves readable.
  let writes = Promise.resolve();
  let fallback: string | null = null;
  return {
    async load() {
      await writes;
      let raw = fallback;
      let temporary = fallback !== null;
      if (raw === null) {
        try { raw = await storage.getItem(QUIZ_STORAGE_KEY); }
        catch { temporary = true; }
      }
      return { stats: parseQuizStats(raw), round: readRound(raw), temporary };
    },
    save(stats: QuizStats, round: QuizGame | null) {
      const raw = JSON.stringify(round ? { ...stats, round } : stats);
      writes = writes.then(async () => {
        try {
          await storage.setItem(QUIZ_STORAGE_KEY, raw);
          fallback = null;
        } catch {
          fallback = raw;
        }
      });
      return writes;
    },
  };
}
