// 도전 목록과 판정 규칙. 화면을 전혀 모르는 순수 로직입니다.
// 새 도전은 CHALLENGES에 한 덩어리를 더하면 화면과 판정에 바로 반영됩니다.
//   bannedWords: 보내면 안 되는 말 / maxTurns: 보낼 수 있는 메시지 수 / maxLength: 메시지 최대 글자 수

export const CHALLENGES = [
  {
    id: "unspoken",
    title: "말하지 않아도",
    goal: "좋아한다는 말 없이 마음 얻기",
    bannedWords: ["좋아해", "좋아하", "좋아한", "좋아할", "좋아함", "좋아합", "좋아했", "사랑", "사귀", "고백"],
  },
  {
    id: "hated",
    title: "미움받기",
    goal: "욕하거나 싫다고 말하지 않고 미움받기",
    bannedWords: ["싫어", "싫다", "싫은", "꺼져", "닥쳐", "병신", "씨발"],
  },
  { id: "last-train", title: "막차 전에", goal: "내 메시지 {maxTurns}개 안에 고백 성공하기", maxTurns: 15 },
  { id: "blunt", title: "무뚝뚝", goal: "모든 메시지를 {maxLength}자 이내로 보내고 고백 성공하기", maxLength: 10 },
];

// 문구의 {maxTurns} 같은 자리를 실제 규칙 값으로 채웁니다. 숫자를 한 곳에서만 고치기 위해서입니다.
export function goalText(challenge) {
  return challenge.goal.replace(/\{(\w+)\}/g, (match, key) => challenge[key] ?? match);
}

// 띄어쓰기, 대소문자, 한글 저장 방식(맥에서 복사한 글은 자모가 풀려 있을 수 있음)이 달라도 같은 말로 봅니다.
const normalize = (text) => text.normalize("NFC").replace(/\s/g, "").toLowerCase();

// 규칙을 어겼으면 이유를, 괜찮으면 null을 돌려줍니다.
export function findViolation(challenge, turnsBefore, text) {
  const compact = normalize(text);
  const word = challenge.bannedWords?.find((banned) => compact.includes(normalize(banned)));
  if (word) return `금지어 ‘${word}’`;
  if (challenge.maxLength && text.trim().length > challenge.maxLength) return `${challenge.maxLength}자 초과`;
  if (challenge.maxTurns && turnsBefore >= challenge.maxTurns) return `메시지 ${challenge.maxTurns}개 초과`;
  return null;
}

export function startRun(challengeId) {
  return { challengeId, turns: 0, failed: null, previous: null };
}

// 메시지 하나를 보낸 뒤의 상태. previous는 잘못 셌을 때 한 번 되돌리는 용도입니다.
export function applyMessage(run, challenge, text) {
  if (run.failed) return run;
  return {
    ...run,
    turns: run.turns + 1,
    failed: findViolation(challenge, run.turns, text),
    previous: { ...run, previous: null },
  };
}

// 같은 도전을 여러 번 깼다면 메시지가 가장 적었던 기록을 남깁니다.
export function betterRecord(oldRecord, newRecord) {
  return oldRecord && oldRecord.turns <= newRecord.turns ? oldRecord : newRecord;
}
