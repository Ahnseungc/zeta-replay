// 저장은 모두 이 브라우저 안에서만 합니다. 외부로 보내는 데이터는 없습니다.
//   run:<채팅방 id>  진행 중인 도전
//   records          { 캐릭터 이름: { 도전 id: { turns, line } } }
//   custom           내가 만들거나 친구에게 받은 도전 목록
//   rivals           { 도전 id: 친구 기록 { name, turns } }

import { betterRecord, CHALLENGES } from "@zeta-replay/challenges";

export async function loadRun(roomId) {
  const key = `run:${roomId}`;
  return (await chrome.storage.local.get(key))[key] ?? null;
}

export function saveRun(roomId, run) {
  const key = `run:${roomId}`;
  return run ? chrome.storage.local.set({ [key]: run }) : chrome.storage.local.remove(key);
}

export async function loadRecords(name) {
  const { records = {} } = await chrome.storage.local.get("records");
  return records[name] ?? {};
}

// 이번 기록이 최고 기록이면 true를 돌려줍니다.
export async function saveRecord(name, challengeId, record) {
  const { records = {} } = await chrome.storage.local.get("records");
  const mine = records[name] ?? {};
  mine[challengeId] = betterRecord(mine[challengeId], record);
  await chrome.storage.local.set({ records: { ...records, [name]: mine } });
  return mine[challengeId] === record;
}

export async function loadCustom() {
  const { custom = [], rivals = {} } = await chrome.storage.local.get(["custom", "rivals"]);
  return { custom, rivals };
}

export async function addCustom(challenge, rival) {
  const { custom, rivals } = await loadCustom();
  const known = [...CHALLENGES, ...custom].some(({ id }) => id === challenge.id);
  await chrome.storage.local.set({
    custom: known ? custom : [...custom, challenge],
    rivals: rival ? { ...rivals, [challenge.id]: rival } : rivals,
  });
}

export async function removeCustom(id) {
  const { custom, rivals } = await loadCustom();
  delete rivals[id];
  await chrome.storage.local.set({ custom: custom.filter((challenge) => challenge.id !== id), rivals });
}
