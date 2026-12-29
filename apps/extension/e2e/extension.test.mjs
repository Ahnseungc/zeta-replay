// 제타와 같은 구조(다른 도메인의 iframe 안에 입력창)를 흉내 낸 페이지에 익스텐션을 올려 확인합니다.
// 실제 제타에는 접속하지 않습니다.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const DIST = new URL("../dist", import.meta.url).pathname;
const HOST = `
  <button data-testid="chat-header-profile">심다은</button>
  <iframe src="https://frame.pingpong.ai/chat#MODE" allow="clipboard-write" style="width:100vw;height:90vh;border:0"></iframe>`;
// #event: 비울 때 input 이벤트가 나는 입력창(실제 제타에서 턴이 안 세졌던 경우), #silent: 나지 않는 입력창
const FRAME = `<!doctype html><meta charset="utf-8">
  <div contenteditable="true" style="position:fixed;bottom:20px;left:20px;right:60px;height:24px"></div>
  <script>
    const box = document.querySelector("div");
    box.onkeydown = (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      box.textContent = "";
      if (location.hash.startsWith("#event")) box.dispatchEvent(new InputEvent("input", { bubbles: true }));
    };
  </script>`;

let browser;
before(async () => {
  browser = await chromium.launchPersistentContext("", {
    channel: "chromium",
    args: [`--disable-extensions-except=${DIST}`, `--load-extension=${DIST}`],
  });
  await browser.route("**/*", (route) => {
    const url = new URL(route.request().url());
    const body = url.host === "frame.pingpong.ai" ? FRAME : HOST.replace("MODE", url.searchParams.get("mode"));
    return route.fulfill({ contentType: "text/html; charset=utf-8", body });
  });
});
after(() => browser?.close());

async function openRoom(mode) {
  const page = await browser.newPage();
  await page.goto(`https://zeta-ai.io/ko/rooms/${mode}?mode=${mode}`);
  const chat = page.frameLocator("iframe");
  const chip = chat.locator(".chip");
  return {
    chat,
    page,
    chip,
    // 화면이 뜬 직후의 클릭은 iframe에 닿지 않을 때가 있어, 패널이 열릴 때까지 다시 누릅니다.
    async openPanel() {
      const panel = chat.locator(".panel");
      for (let i = 0; i < 10 && !(await panel.isVisible()); i++) {
        await chip.click();
        await panel.waitFor({ timeout: 1000 }).catch(() => {});
      }
      assert.ok(await panel.isVisible(), "패널이 열리지 않았습니다");
    },
    async type(text) {
      await chat.locator("[contenteditable]").click();
      await page.keyboard.type(text);
    },
    async expectChip(text) {
      const deadline = Date.now() + 5000;
      while ((await chip.innerText()) !== text && Date.now() < deadline) await page.waitForTimeout(100);
      assert.equal(await chip.innerText(), text);
    },
  };
}

for (const mode of ["event", "silent"]) {
  test(`보낸 메시지만 세고 금지어를 알린다 (${mode})`, async () => {
    const { chat, page, openPanel, type, expectChip } = await openRoom(mode);
    await openPanel();
    await chat.getByText("심다은 2회차").waitFor();
    await chat.getByText("미움받기").first().click();
    await chat.getByText("이 방에서 시작").click();
    await expectChip("미움받기 · 0턴");

    await type("막대사탕 뺏어 먹기");
    await page.keyboard.press("Enter");
    await expectChip("미움받기 · 1턴");

    await type("지울");
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Backspace");
    await page.waitForTimeout(500);
    await expectChip("미움받기 · 1턴");

    await type("싫어");
    await expectChip("보내면 실패: 금지어 ‘싫어’");
    await page.waitForTimeout(1000);
    await page.keyboard.press("Enter");
    await expectChip("실패: 금지어 ‘싫어’");

    await openPanel();
    await chat.getByText("방금 메시지 빼기").click();
    await expectChip("미움받기 · 1턴");
    await page.reload();
    await expectChip("미움받기 · 1턴");

    await openPanel();
    await chat.getByText("성공했어요").click();
    await chat.getByText("1턴 만에 성공").waitFor();
  });
}

test("도전을 만들어 친구에게 보내고, 받은 친구가 기록을 겨룬다", async () => {
  const { chat, page, chip, openPanel, type } = await openRoom("event-share");
  const panel = chat.locator(".panel");
  const button = (name) => panel.getByRole("button", { name, exact: true });
  const send = async (text) => {
    await type(text);
    await page.waitForTimeout(1100);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
  };

  await openPanel();
  await button("도전 만들기").click();
  await button("저장").click();
  await panel.getByRole("alert").waitFor();
  await panel.getByLabel("도전 이름").fill("웃음기 빼고");
  await panel.getByLabel("목표").fill("ㅋㅋ 없이 고백하기");
  await panel.getByLabel("금지어 (쉼표로 구분)").fill("ㅋㅋ, ㅎㅎ");
  await panel.getByLabel("최대 메시지 수").fill("300");
  await button("저장").click();
  await panel.getByText("최대 메시지 수는 1~200 사이의 숫자로 적어 주세요.").waitFor();
  await panel.getByLabel("최대 메시지 수").fill("");
  await button("저장").click();

  await button("이 방에서 시작").click();
  await send("오늘 어땠어?");
  await send("나랑 산책 갈래?");
  await openPanel();
  await button("성공했어요").click();
  await button("친구에게 도전장 보내기").click();
  const invite = await panel.getByLabel("보낼 도전장").inputValue();
  assert.match(invite, /내 기록은 심다은 2턴/);

  // 친구 쪽: 도전이 없는 상태에서 받은 글을 붙여 넣습니다.
  await button("목록으로").click();
  await panel.getByText("웃음기 빼고").click();
  await button("삭제").click();
  await panel.getByText("웃음기 빼고").waitFor({ state: "detached" });
  await button("친구 도전장 받기").click();
  await panel.getByLabel("도전장").fill("아무 글");
  await button("받기").click();
  await panel.getByRole("alert").waitFor();
  await panel.getByLabel("도전장").fill(invite);
  await button("받기").click();
  await panel.getByText("친구 기록: 심다은 2턴").waitFor();
  await button("이 방에서 시작").click();
  await send("ㅋㅋ 안녕");
  assert.match(await chip.innerText(), /실패: 금지어 ‘ㅋㅋ’/);
  await openPanel();
  await button("처음부터 다시 도전").click();
  await send("안녕");
  await button("성공했어요").click();
  await panel.getByText("친구보다 1턴 빨랐어요!").waitFor();
});
