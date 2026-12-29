// 화면 그리기. Shadow DOM 안에 그려 제타 스타일과 서로 섞이지 않게 합니다.

import { goalText } from "@zeta-replay/challenges";
import { LIMITS } from "@zeta-replay/challenges/share";

const PANEL_CSS = `
  :host { all: initial; font-family: Pretendard, "Pretendard Variable", system-ui, sans-serif; }
  * { box-sizing: border-box; margin: 0; }
  [hidden] { display: none !important; }
  button { font: inherit; color: inherit; border: 0; cursor: pointer; }
  button:focus-visible, input:focus-visible, textarea:focus-visible { outline: 2px solid #a08bff; outline-offset: 2px; }
  .chip { position: fixed; z-index: 2147483646; height: 36px; padding: 0 14px; border-radius: 18px;
    background: #26242e; color: #fff; font-size: 14px; font-weight: 600; box-shadow: 0 0 0 1px #ffffff1f; }
  .chip:hover { background: #353142; }
  .chip.warn, .chip.warn:hover { background: #a3263a; }
  .panel { position: fixed; z-index: 2147483647; width: min(320px, calc(100vw - 24px)); padding: 16px;
    max-height: 70vh; overflow-y: auto; border-radius: 16px; background: #1f1e24; color: #fff;
    font-size: 14px; line-height: 1.5; box-shadow: 0 0 0 1px #ffffff1f, 0 12px 32px #000a; }
  .panel > * + * { margin-top: 10px; }
  h2 { font-size: 16px; overflow-wrap: anywhere; }
  .muted { color: #c9c6d3; }
  .bad { color: #ff9dab; font-weight: 600; }
  .item { display: block; width: 100%; padding: 10px 12px; border-radius: 10px; background: #2b2932; text-align: left; }
  .item:hover { background: #383543; }
  .item b, .item span { display: block; }
  .item .record { color: #8fe0b8; overflow-wrap: anywhere; }
  .count { font-size: 28px; font-weight: 800; }
  .main { width: 100%; padding: 10px; border-radius: 10px; background: #5c3df0; font-weight: 600; }
  .main:hover { background: #6e52f5; }
  .cleared { padding: 20px 16px; border-radius: 12px; background: #5c3df0; text-align: center; overflow-wrap: anywhere; }
  .cleared > * + * { margin-top: 6px; }
  .cleared .line { font-size: 18px; font-weight: 700; }
  .row { display: flex; flex-wrap: wrap; gap: 4px 16px; }
  .link { padding: 4px 0; background: none; color: #c9c6d3; text-decoration: underline; }
  input, textarea { width: 100%; padding: 10px; border: 0; border-radius: 10px; background: #2b2932; color: #fff; font: inherit; }
  textarea { display: block; resize: vertical; overflow-wrap: anywhere; }
  input::placeholder, textarea::placeholder { color: #a5a1b2; }
  label { display: block; color: #c9c6d3; }
  label input { margin-top: 4px; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
`;

// 유저와 캐릭터가 쓴 글은 textContent로만 들어갑니다.
function make(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), { ...(tag === "button" && { type: "button" }), ...props });
  node.append(...children);
  return node;
}

export function createPanel() {
  const host = make("div", { id: "zeta-replay" });
  const root = host.attachShadow({ mode: "open" });
  const chip = make("button", { className: "chip", hidden: true });
  const panel = make("section", { className: "panel", hidden: true, ariaLabel: "2회차 모드" });
  panel.setAttribute("role", "dialog");
  root.append(make("style", { textContent: PANEL_CSS }), chip, panel);
  document.body.append(host);
  // 패널에 쓰는 글이나 클릭이 제타의 단축키와 바깥 클릭 처리로 새지 않게 합니다.
  for (const type of ["keydown", "keyup", "keypress", "input", "paste", "pointerdown", "mousedown", "click"]) {
    host.addEventListener(type, (event) => event.stopPropagation());
  }
  return { host, chip, panel };
}

export function placePanel({ chip, panel }, composer) {
  const rect = composer?.getBoundingClientRect();
  // 상대 말풍선은 왼쪽에 붙으므로, 답장을 가리지 않게 입력칸 오른쪽 끝에 맞춥니다.
  const right = Math.max(12, Math.min(innerWidth - (rect?.right ?? innerWidth), innerWidth - 332));
  const bottom = rect ? innerHeight - rect.top + 22 : 96;
  chip.style.right = panel.style.right = `${right}px`;
  chip.style.bottom = `${bottom}px`;
  panel.style.bottom = `${bottom + 44}px`;
}

export function renderChip({ chip }, run, challenge, draftViolation) {
  chip.hidden = false; // 방 정보를 읽기 전에는 보여 줄 글이 없어 숨겨 둡니다.
  chip.classList.toggle("warn", Boolean(run && (run.failed || draftViolation)));
  if (!run) chip.textContent = "2회차 도전";
  else if (run.failed) chip.textContent = `실패: ${run.failed}`;
  else if (draftViolation) chip.textContent = `보내면 실패: ${draftViolation}`;
  else chip.textContent = `${challenge.title} · ${turnLabel(run, challenge)}`;
}

function turnLabel(run, challenge) {
  return challenge.maxTurns ? `${run.turns}/${challenge.maxTurns}` : `${run.turns}턴`;
}

export function listView(name, challenges, records, rivals, { onPick, onCreate, onReceive }) {
  const done = challenges.filter(({ id }) => records[id]).length;
  return [
    make("h2", {}, `${name} 2회차`),
    make("p", { className: "muted" }, `도전 ${challenges.length}개 중 ${done}개 달성`),
    ...challenges.map((challenge) => {
      const record = records[challenge.id];
      const item = make("button", { className: "item", onclick: () => onPick(challenge.id) },
        make("b", {}, challenge.title), make("span", { className: "muted" }, goalText(challenge)));
      if (rivals[challenge.id]) item.append(make("span", {}, rivalText(rivals[challenge.id])));
      if (record) {
        const line = record.line ? ` “${record.line}”` : "";
        item.append(make("span", { className: "record" }, `✓ 최단 ${record.turns}턴${line}`));
      }
      return item;
    }),
    make("div", { className: "row" },
      make("button", { className: "link", onclick: onCreate }, "도전 만들기"),
      make("button", { className: "link", onclick: onReceive }, "친구 도전장 받기")),
  ];
}

const rivalText = ({ name, turns }) => `친구 기록: ${name} ${turns}턴`;

export function readyView(challenge, rival, isCustom, { onStart, onBack, onShare, onRemove }) {
  const links = make("div", { className: "row" },
    make("button", { className: "link", onclick: () => onShare(challenge) }, "친구에게 보내기"));
  if (isCustom) links.append(make("button", { className: "link", onclick: () => onRemove(challenge.id) }, "삭제"));
  links.append(make("button", { className: "link", onclick: onBack }, "뒤로"));
  return [
    make("h2", {}, challenge.title),
    make("p", { className: "muted" }, goalText(challenge)),
    make("p", { className: "muted" }, ruleText(challenge)),
    ...(rival ? [make("p", { className: "record" }, rivalText(rival))] : []),
    make("p", {}, "대화 초반에 시작해 주세요. 관계가 이미 정해진 방에서는 도전의 재미가 줄어요."),
    make("button", { className: "main", onclick: () => onStart(challenge.id) }, "이 방에서 시작"),
    links,
  ];
}

function ruleText({ bannedWords, maxTurns, maxLength }) {
  return [
    bannedWords && `금지어 ${bannedWords.join(", ")}`,
    maxTurns && `메시지 ${maxTurns}개까지`,
    maxLength && `한 번에 ${maxLength}자까지`,
  ].filter(Boolean).join(" / ");
}

const field = (label, props) => {
  const input = make("input", props);
  return { input, label: make("label", {}, label, input) };
};

export function createView({ onSave, onBack }) {
  const title = field("도전 이름", { maxLength: 20, placeholder: "웃음기 빼고" });
  const goal = field("목표", { maxLength: 60, placeholder: "ㅋㅋ 없이 진지하게 고백하기" });
  const words = field("금지어 (쉼표로 구분)", { maxLength: 200, placeholder: "ㅋㅋ, ㅎㅎ" });
  const turns = field("최대 메시지 수", { type: "number", min: 1, max: LIMITS.maxTurns, placeholder: "없음" });
  const length = field("최대 글자 수", { type: "number", min: 1, max: LIMITS.maxLength, placeholder: "없음" });
  const error = make("p", { className: "bad", hidden: true, role: "alert" });
  const fail = (message) => {
    error.textContent = message;
    error.hidden = false;
  };
  const save = async () => {
    const bannedWords = words.input.value.split(",").map((word) => word.replace(/\s/g, "")).filter(Boolean);
    // 한도를 넘은 규칙은 저장할 때 빠지므로, 모르고 지나가지 않게 먼저 알립니다.
    if (!turns.input.validity.valid) return fail(`최대 메시지 수는 1~${LIMITS.maxTurns} 사이의 숫자로 적어 주세요.`);
    if (!length.input.validity.valid) return fail(`최대 글자 수는 1~${LIMITS.maxLength} 사이의 숫자로 적어 주세요.`);
    if (new Set(bannedWords).size > LIMITS.words) return fail(`금지어는 ${LIMITS.words}개까지 정할 수 있어요.`);
    if (bannedWords.some((word) => word.length > LIMITS.wordLength)) return fail(`금지어는 하나에 ${LIMITS.wordLength}자까지 적을 수 있어요.`);
    const saved = await onSave({
      title: title.input.value,
      goal: goal.input.value,
      bannedWords,
      maxTurns: turns.input.valueAsNumber,
      maxLength: length.input.valueAsNumber,
    });
    if (!saved) fail("이름과 목표를 적고, 규칙을 하나 이상 정해 주세요.");
  };
  return [
    make("h2", {}, "도전 만들기"),
    title.label, goal.label, words.label,
    make("div", { className: "pair" }, turns.label, length.label),
    error,
    make("button", { className: "main", onclick: save }, "저장"),
    make("button", { className: "link", onclick: onBack }, "뒤로"),
  ];
}

export function receiveView({ onAccept, onBack }) {
  const box = make("textarea", { rows: 4, placeholder: "친구가 보낸 글을 그대로 붙여 넣으세요", ariaLabel: "도전장" });
  const error = make("p", { className: "bad", hidden: true, role: "alert" }, "도전장 코드를 찾지 못했어요. 받은 글 전체를 복사했는지 확인해 주세요.");
  return [
    make("h2", {}, "친구 도전장 받기"),
    box, error,
    make("button", { className: "main", onclick: async () => (error.hidden = await onAccept(box.value)) }, "받기"),
    make("button", { className: "link", onclick: onBack }, "뒤로"),
  ];
}

export function shareView({ text, copied }, { onBack }) {
  return [
    make("h2", {}, "도전장"),
    make("p", {}, copied ? "복사했어요. 메신저에 붙여 넣어 보내세요." : "아래 글을 복사해 친구에게 보내세요."),
    make("textarea", { rows: 7, readOnly: true, value: text, ariaLabel: "보낼 도전장", onfocus: (event) => event.target.select() }),
    make("button", { className: "main", onclick: onBack }, "목록으로"),
  ];
}

export function clearedView(name, { challenge, turns, line, isBest, rival }, { onBack, onShare }) {
  const card = make("div", { className: "cleared" },
    make("p", {}, `${name} · ${challenge.title}`),
    make("p", { className: "count" }, `${turns}턴 만에 성공`));
  if (line) card.append(make("p", { className: "line" }, `“${line}”`));
  if (isBest) card.append(make("p", {}, "최고 기록이에요!"));
  if (rival) card.append(make("p", {}, versusText(turns, rival)));
  return [
    card,
    make("button", { className: "main", onclick: () => onShare(challenge) }, "친구에게 도전장 보내기"),
    make("button", { className: "link", onclick: onBack }, "다른 도전 보기"),
  ];
}

function versusText(turns, rival) {
  const gap = rival.turns - turns;
  if (gap > 0) return `친구보다 ${gap}턴 빨랐어요!`;
  if (gap < 0) return `친구 기록까지 ${-gap}턴 남았어요.`;
  return "친구와 같은 기록이에요!";
}

export function runView(run, challenge, composerFound, { onClear, onUndo, onCount, onQuit, onRestart }) {
  const links = make("div", { className: "row" });
  if (run.previous) links.append(make("button", { className: "link", onclick: onUndo }, "방금 메시지 빼기"));
  if (!composerFound && !run.failed) links.append(make("button", { className: "link", onclick: onCount }, "직접 1턴 세기"));
  links.append(make("button", { className: "link", onclick: onQuit }, "다른 도전 고르기"));

  const head = [
    make("h2", {}, challenge.title),
    make("p", { className: "muted" }, goalText(challenge)),
    make("p", { className: "count" }, turnLabel(run, challenge)),
  ];
  if (run.failed) {
    return [...head,
      make("p", { className: "bad" }, `실패했어요. ${run.failed}`),
      make("button", { className: "main", onclick: onRestart }, "처음부터 다시 도전"),
      links];
  }
  const line = make("input", { maxLength: 100, placeholder: "결정적인 대사 (선택)", ariaLabel: "결정적인 대사" });
  return [...head, line,
    make("button", { className: "main", disabled: run.turns === 0, onclick: () => onClear(line.value.trim()) }, "성공했어요"),
    links];
}
