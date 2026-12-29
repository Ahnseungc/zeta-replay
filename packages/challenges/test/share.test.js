import assert from "node:assert/strict";
import test from "node:test";
import { CHALLENGES } from "../src/index.js";
import { createChallenge, decodeInvite, encodeInvite } from "../src/share.js";

const mine = createChallenge({ title: "웃음기 빼고", goal: "ㅋㅋ 없이 고백하기", bannedWords: ["ㅋㅋ", " ㅎ ㅎ ", "ㅋㅋ", ""] });
const encode = (payload) => `ZR1.${Buffer.from(JSON.stringify(payload)).toString("base64url")}`;

test("금지어는 공백과 중복을 정리한다", () => {
  assert.deepEqual(mine.bannedWords, ["ㅋㅋ", "ㅎㅎ"]);
});

test("이름, 목표, 규칙 중 하나라도 없으면 만들지 않는다", () => {
  assert.equal(createChallenge({ title: "이름만", goal: "목표만" }), null);
  assert.equal(createChallenge({ title: "", goal: "목표", maxTurns: 3 }), null);
  assert.equal(createChallenge({ title: "음수", goal: "목표", maxTurns: -1 }), null);
});

test("보낸 도전과 기록을 그대로 받는다", () => {
  const best = { name: "심다은", turns: 11 };
  const message = `도전장이 왔어요!\n${encodeInvite(mine, best)}\n붙여 넣으세요`;
  assert.deepEqual(decodeInvite(message), { challenge: mine, best });
  assert.deepEqual(decodeInvite(encodeInvite(CHALLENGES[1])), { challenge: CHALLENGES[1], best: null });
});

test("망가지거나 조작된 코드는 거르고, 모르는 값은 버린다", () => {
  for (const bad of ["", "안녕", "ZR1.@@@", "ZR1.abcd", encode(null), encode({ challenge: { title: 1, goal: {} } })]) {
    assert.equal(decodeInvite(bad), null, bad);
  }
  const { challenge } = decodeInvite(encode({ challenge: { ...mine, id: "hated-2", evil: "<img>", title: "가".repeat(500) } }));
  assert.equal(challenge.title.length, 20);
  assert.equal(challenge.evil, undefined);
  assert.match(challenge.id, /^custom-/);
});
