// iframe과 제타 본문은 도메인이 달라 직접 대화할 수 없습니다. 같은 탭 안에서 말을 전달해 줍니다.
import { ROOM_CHANGED, ROOM_INFO } from "./messages.js";

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message === ROOM_CHANGED) {
    chrome.tabs.sendMessage(sender.tab.id, message).catch(() => {});
  }
  if (message === ROOM_INFO) {
    chrome.tabs.sendMessage(sender.tab.id, message, { frameId: 0 }).then(reply, () => reply(null));
    return true; // 답이 나중에 온다는 표시
  }
});
