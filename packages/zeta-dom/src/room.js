// 제타 본문(zeta-ai.io)에서 채팅방 정보를 읽습니다. 채팅 iframe 안에서는 볼 수 없는 정보입니다.

export function readRoom() {
  return {
    id: location.pathname.match(/\/rooms\/([^/]+)/)?.[1] ?? "unknown",
    name: document.querySelector('[data-testid="chat-header-profile"]')?.innerText.trim() || "이 캐릭터",
  };
}

// 제타는 새로고침 없이 방을 옮길 수 있어 주소가 바뀌는지 확인합니다.
export function watchRoom(onChange) {
  let lastPath = location.pathname;
  setInterval(() => {
    if (location.pathname === lastPath) return;
    lastPath = location.pathname;
    onChange();
  }, 500);
}
