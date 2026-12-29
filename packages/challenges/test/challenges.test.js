import test from "node:test";
import assert from "node:assert/strict";
import * as c from "../src/index.js";

const get = (id) => c.CHALLENGES.find((x) => x.id === id);

test("금지어는 띄어 써도 잡는다", () => {
  assert.equal(c.findViolation(get("unspoken"), 0, "나랑 사 귀 자"), "금지어 ‘사귀’");
  assert.equal(c.findViolation(get("unspoken"), 0, "오늘 뭐 했어?"), null);
});

test("좋아한다, 싫다는 말은 어미가 달라도 잡는다", () => {
  for (const text of ["널 좋아하는 것 같아", "좋아합니다", "좋아했어", "좋아할래", "좋아함"]) {
    assert.ok(c.findViolation(get("unspoken"), 0, text), text);
  }
  assert.equal(c.findViolation(get("unspoken"), 0, "좋아, 같이 가자"), null);
  for (const text of ["너 싫다", "싫은데"]) assert.ok(c.findViolation(get("hated"), 0, text), text);
});

test("대소문자와 풀어진 한글도 같은 말로 본다", () => {
  assert.equal(c.findViolation({ bannedWords: ["OK"] }, 0, "ok 알겠어"), "금지어 ‘OK’");
  assert.equal(c.findViolation(get("unspoken"), 0, "좋아해".normalize("NFD")), "금지어 ‘좋아해’");
});

test("문구의 숫자는 실제 규칙을 따라간다", () => {
  assert.equal(c.goalText({ goal: "{maxTurns}개 안에", maxTurns: 3 }), "3개 안에");
  for (const challenge of c.CHALLENGES) assert.doesNotMatch(c.goalText(challenge), /[{}]|undefined/);
});

test("미움받기는 욕과 싫다는 말만 막는다", () => {
  assert.equal(c.findViolation(get("hated"), 0, "너 진짜 싫어"), "금지어 ‘싫어’");
  assert.equal(c.findViolation(get("hated"), 0, "네 막대사탕 내가 다 먹었어"), null);
});

test("글자 수는 10자까지 괜찮고 11자부터 실패다", () => {
  assert.equal(c.findViolation(get("blunt"), 0, "가".repeat(10)), null);
  assert.equal(c.findViolation(get("blunt"), 0, "가".repeat(11)), "10자 초과");
});

test("15번째 메시지는 괜찮고 16번째에 실패한다", () => {
  const challenge = get("last-train");
  let run = c.startRun(challenge.id);
  for (let i = 0; i < 15; i++) run = c.applyMessage(run, challenge, "안녕");
  assert.equal(run.failed, null);
  run = c.applyMessage(run, challenge, "안녕");
  assert.equal(run.failed, "메시지 15개 초과");
  assert.equal(run.previous.turns, 15);
});

test("더 적은 턴의 기록만 남는다", () => {
  assert.equal(c.betterRecord({ turns: 8 }, { turns: 11 }).turns, 8);
  assert.equal(c.betterRecord({ turns: 11 }, { turns: 8 }).turns, 8);
  assert.equal(c.betterRecord(undefined, { turns: 8 }).turns, 8);
});
