// 제타 입력창을 찾고, 읽고, 전송을 감지하는 파일. 제타 화면이 바뀌면 여기만 보면 됩니다.

const COMPOSER_SELECTOR = [
  "textarea",
  'input[type="text"]',
  "[contenteditable]:not([contenteditable='false'])",
].join(",");

// 클래스 이름은 배포 때마다 바뀔 수 있어 쓰지 않습니다.
// 화면 아래쪽 절반에 보이는 입력 요소 중 가장 아래 것을 채팅 입력창으로 봅니다.
export function findComposer() {
  return [...document.querySelectorAll(COMPOSER_SELECTOR)]
    .map((el) => ({ el, rect: el.getBoundingClientRect() }))
    .filter(({ rect }) => rect.width > 100 && rect.height > 0)
    .filter(({ rect }) => rect.bottom > innerHeight / 2 && rect.top < innerHeight)
    .sort((a, b) => b.rect.bottom - a.rect.bottom)[0]?.el ?? null;
}

function readComposer(el) {
  return (el.matches("textarea, input") ? el.value : el.innerText).trim();
}

// 전송 버튼을 찾지 않고 전송을 알아내는 방법:
// 글이 있던 입력창이 비었는데, 마지막 동작이 지우기 키가 아니었다면 보낸 것으로 봅니다.
export function watchComposer({ onChange, onSend }) {
  let composer = null;
  let text = "";
  let erasing = false;
  let lastSentAt = 0;

  // 한글 조합 중에는 event.key가 "Process"로 나올 수 있어 물리 키인 event.code를 봅니다.
  document.addEventListener("keydown", ({ code, metaKey, ctrlKey }) => {
    const cutOrUndo = (metaKey || ctrlKey) && (code === "KeyX" || code === "KeyZ");
    erasing = code === "Backspace" || code === "Delete" || cutOrUndo;
  }, true);
  document.addEventListener("pointerdown", () => (erasing = false), true);

  function update(current) {
    if (current === text) return;
    const before = text;
    text = current;
    // 한글은 전송 직후 마지막 글자가 잠깐 되살아났다 지워질 수 있어, 1초 안의 두 번째 비움은 무시합니다.
    if (!current && !erasing && Date.now() - lastSentAt > 1000) {
      lastSentAt = Date.now();
      onSend(before);
    }
    onChange(current);
  }

  function sync() {
    const found = findComposer();
    if (!found) return;
    const switched = composer?.isConnected && found !== composer;
    composer = found;
    if (switched) text = readComposer(found);
    else update(readComposer(found));
  }

  // 입력창이 막 나타났을 때 보낸 메시지도 놓치지 않게, 입력이 들어온 순간 입력창부터 다시 찾습니다.
  document.addEventListener("input", sync, true);
  // 제타가 코드로 바꾼 글은 input 이벤트가 없을 수 있어 주기적으로도 확인합니다.
  setInterval(sync, 200);
}
