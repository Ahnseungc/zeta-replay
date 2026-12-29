// 흐름 연결: 도전 고르기 → 보내는 메시지 확인 → 성공 기록.
// 메시지를 대신 쓰거나 보내거나 막지 않습니다. 알려 주기만 합니다.

// 채팅 iframe(frame.pingpong.ai) 안에서 실행됩니다.
import { applyMessage, CHALLENGES, findViolation, goalText, startRun } from "@zeta-replay/challenges";
import { createChallenge, decodeInvite, encodeInvite } from "@zeta-replay/challenges/share";
import { findComposer, watchComposer } from "@zeta-replay/zeta-dom";
import { ROOM_CHANGED, ROOM_INFO } from "./messages.js";
import {
  clearedView, createPanel, createView, listView, placePanel, readyView, receiveView, renderChip, runView, shareView,
} from "./panel.js";
import { addCustom, loadCustom, loadRecords, loadRun, removeCustom, saveRecord, saveRun } from "./store.js";

const ui = createPanel();
let room = { id: "unknown", name: "이 캐릭터" };
let run = null;
let draft = "";
let custom = []; // 내가 만들거나 친구에게 받은 도전
let rivals = {}; // 도전별 친구 기록
let view = { name: "list" }; // 도전 중이 아닐 때 보여 줄 화면

const findChallenge = (challengeId) => [...CHALLENGES, ...custom].find(({ id }) => id === challengeId);
const currentChallenge = () => findChallenge(run?.challengeId);

function show(name, data = {}) {
  view = { name, ...data };
  return render();
}

async function setRun(next) {
  run = next;
  await saveRun(room.id, run);
  await render();
}

async function render() {
  const challenge = currentChallenge();
  const draftViolation = challenge && draft ? findViolation(challenge, run.turns, draft) : null;
  renderChip(ui, run, challenge, draftViolation);
  if (ui.panel.hidden) return;
  ui.panel.replaceChildren(...(await currentView(challenge)));
}

async function currentView(challenge) {
  if (challenge) return runView(run, challenge, Boolean(findComposer()), actions);
  if (view.name === "cleared") return clearedView(room.name, view.result, actions);
  if (view.name === "ready") {
    const { id } = view.challenge;
    return readyView(view.challenge, rivals[id], custom.some((mine) => mine.id === id), actions);
  }
  if (view.name === "create") return createView(actions);
  if (view.name === "receive") return receiveView(actions);
  if (view.name === "share") return shareView(view, actions);
  return listView(room.name, [...CHALLENGES, ...custom], await loadRecords(room.name), rivals, actions);
}

// 도전장에는 도전 규칙과 이 캐릭터에서 세운 내 최단 기록만 담습니다. 대사는 담지 않습니다.
async function inviteText(challenge) {
  const record = (await loadRecords(room.name))[challenge.id];
  const best = record && { name: room.name, turns: record.turns };
  return [
    `[제타 2회차 도전장] ${challenge.title}`,
    goalText(challenge),
    best ? `내 기록은 ${best.name} ${best.turns}턴. 넌 몇 턴이면 돼?` : "너도 한번 깨 봐!",
    "",
    encodeInvite(challenge, best),
    "2회차 모드 > 친구 도전장 받기에 이 글을 붙여 넣으세요.",
    "https://github.com/Ahnseungc/zeta-replay",
  ].join("\n");
}

async function refreshCustom() {
  ({ custom, rivals } = await loadCustom());
}

const actions = {
  onBack: () => show("list"),
  onCreate: () => show("create"),
  onReceive: () => show("receive"),
  onPick: (challengeId) => show("ready", { challenge: findChallenge(challengeId) }),
  onStart(challengeId) {
    view = { name: "list" };
    ui.panel.hidden = true; // 대화를 가리지 않게 닫고, 진행 상황은 버튼에 보여 줍니다.
    setRun(startRun(challengeId));
  },
  async onSave(input) {
    const challenge = createChallenge(input);
    if (!challenge) return false;
    await addCustom(challenge);
    await refreshCustom();
    show("ready", { challenge });
    return true;
  },
  async onAccept(text) {
    const invite = decodeInvite(text);
    if (!invite) return false;
    await addCustom(invite.challenge, invite.best);
    await refreshCustom();
    show("ready", { challenge: invite.challenge });
    return true;
  },
  async onRemove(challengeId) {
    await removeCustom(challengeId);
    await refreshCustom();
    show("list");
  },
  async onShare(challenge) {
    const text = await inviteText(challenge);
    const copied = await navigator.clipboard.writeText(text).then(() => true, () => false);
    show("share", { text, copied });
  },
  onRestart: () => setRun(startRun(run.challengeId)),
  onQuit: () => setRun(null),
  onUndo: () => setRun(run.previous),
  onCount: () => setRun(applyMessage(run, currentChallenge(), "")),
  async onClear(line) {
    const { turns } = run;
    const challenge = currentChallenge();
    const isBest = await saveRecord(room.name, challenge.id, { turns, line });
    view = { name: "cleared", result: { challenge, turns, line, isBest, rival: rivals[challenge.id] } };
    await setRun(null);
  },
};

// 제타 본문이 iframe보다 늦게 뜨면 답이 없을 수 있어, 답할 때까지 몇 번 더 묻습니다.
async function askRoom(attempts = 10) {
  for (let i = 0; i < attempts; i++) {
    const answer = await chrome.runtime.sendMessage(ROOM_INFO);
    if (answer) return answer;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return room;
}

async function loadRoom() {
  room = await askRoom();
  await refreshCustom();
  run = await loadRun(room.id);
  // 업데이트로 사라진 도전이 저장돼 있으면 버립니다.
  if (run && !currentChallenge()) run = null;
}

ui.chip.addEventListener("click", async () => {
  ui.panel.hidden = !ui.panel.hidden;
  if (ui.panel.hidden) return show("list");
  // 이름은 늦게 뜰 수 있어 패널을 열 때마다 다시 확인합니다.
  await loadRoom();
  render();
});
ui.panel.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  ui.panel.hidden = true;
  ui.chip.focus();
});

watchComposer({
  onChange(text) {
    draft = text;
    // 패널에 대사를 적는 중에 지워지지 않도록 버튼만 새로 그립니다.
    renderChip(ui, run, currentChallenge(), run && draft ? findViolation(currentChallenge(), run.turns, draft) : null);
  },
  onSend(text) {
    if (run) setRun(applyMessage(run, currentChallenge(), text));
  },
});

chrome.runtime.onMessage.addListener((message) => {
  if (message === ROOM_CHANGED) loadRoom().then(() => show("list"));
});

// 입력창은 늦게 나타나고 높이도 변하므로 주기적으로 위치를 맞춥니다.
const reposition = () => placePanel(ui, findComposer());
setInterval(reposition, 500);
addEventListener("resize", reposition);
reposition();
loadRoom().finally(render);
