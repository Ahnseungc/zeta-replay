// zeta-ai.io 본문에서 실행됩니다. 채팅방 정보를 iframe 쪽에 알려 줍니다.
import { readRoom, watchRoom } from "@zeta-replay/zeta-dom";
import { ROOM_CHANGED, ROOM_INFO } from "./messages.js";

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message === ROOM_INFO) reply(readRoom());
});

watchRoom(() => chrome.runtime.sendMessage(ROOM_CHANGED));
