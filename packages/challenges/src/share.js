// 유저가 도전을 직접 만들고, 코드 한 줄로 친구에게 보내는 로직입니다.
// 서버 없이 도전 내용을 코드 안에 모두 담습니다. 남이 보낸 코드는 믿지 않고 값을 하나씩 확인합니다.
import { CHALLENGES } from "./index.js";

const PREFIX = "ZR1.";
export const LIMITS = { title: 20, goal: 60, words: 10, wordLength: 20, maxTurns: 200, maxLength: 500, name: 30 };

const clean = (value, limit) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, limit) : "");
const count = (value, limit) => (Number.isInteger(value) && value >= 1 && value <= limit ? value : undefined);

// 내용이 같으면 id도 같아, 같은 도전을 여러 번 받아도 하나로 합쳐집니다.
function contentId(text) {
  let hash = 5381;
  for (const char of text) hash = ((hash * 33) ^ char.codePointAt(0)) >>> 0;
  return `custom-${hash.toString(36)}`;
}

// 이름, 목표, 규칙이 하나 이상 있으면 도전을, 아니면 null을 돌려줍니다.
export function createChallenge(input) {
  const words = Array.isArray(input?.bannedWords) ? input.bannedWords : [];
  const bannedWords = [...new Set(words.map((word) => clean(word, LIMITS.wordLength).replace(/\s/g, "")))]
    .filter(Boolean)
    .slice(0, LIMITS.words);
  const rules = {
    ...(bannedWords.length && { bannedWords }),
    ...(count(input?.maxTurns, LIMITS.maxTurns) && { maxTurns: input.maxTurns }),
    ...(count(input?.maxLength, LIMITS.maxLength) && { maxLength: input.maxLength }),
  };
  const title = clean(input?.title, LIMITS.title);
  const goal = clean(input?.goal, LIMITS.goal);
  if (!title || !goal || Object.keys(rules).length === 0) return null;
  return { id: contentId(JSON.stringify([title, goal, rules])), title, goal, ...rules };
}

// best: { name: 캐릭터 이름, turns } 내 기록. 없으면 도전만 보냅니다.
export function encodeInvite(challenge, best) {
  const builtIn = CHALLENGES.some(({ id }) => id === challenge.id);
  const payload = { challenge: builtIn ? { id: challenge.id } : challenge, ...(best && { best }) };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const base64 = btoa(String.fromCharCode(...bytes));
  return PREFIX + base64.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

// 메신저에서 받은 글을 통째로 붙여 넣어도 코드만 찾아 읽습니다. 잘못된 코드면 null입니다.
export function decodeInvite(text) {
  const code = String(text).match(/ZR1\.([A-Za-z0-9_-]{1,4000})/)?.[1];
  if (!code) return null;
  try {
    const binary = atob(code.replaceAll("-", "+").replaceAll("_", "/"));
    const payload = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0))));
    const challenge = CHALLENGES.find(({ id }) => id === payload.challenge?.id) ?? createChallenge(payload.challenge);
    if (!challenge) return null;
    const name = clean(payload.best?.name, LIMITS.name);
    const turns = count(payload.best?.turns, 9999);
    return { challenge, best: name && turns ? { name, turns } : null };
  } catch {
    return null;
  }
}
