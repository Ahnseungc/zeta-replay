# 기여하기

## 개발 환경

Node 22 이상이 필요합니다.

```bash
npm install
npm run dev        # 고칠 때마다 다시 빌드
npm test           # 규칙 테스트
```

`chrome://extensions`에서 `apps/extension/dist` 폴더를 불러옵니다. 코드를 고친 뒤에는 익스텐션과 채팅방을 모두 새로고침하세요.

브라우저 테스트는 처음 한 번 크롬을 받은 뒤 실행합니다.

```bash
npx playwright install chromium
npm run test:e2e
```

## 새 도전 더하기

`packages/challenges/src/index.js`의 `CHALLENGES`에 한 덩어리를 더하면 됩니다. 화면은 고치지 않아도 됩니다.

```js
{ id: "no-laugh", title: "웃음기 빼고", goal: "ㅋㅋ 없이 진지하게 고백하기", bannedWords: ["ㅋㅋ", "ㅎㅎ"] },
```

| 규칙 | 뜻 |
|---|---|
| `bannedWords` | 보내면 실패하는 말 |
| `maxTurns` | 보낼 수 있는 메시지 수 |
| `maxLength` | 메시지 하나의 최대 글자 수 |

`goal`에 `{maxTurns}`처럼 쓰면 규칙의 값이 들어갑니다. 이미 공개한 도전의 `id`는 저장된 기록과 이어져 있으니 바꾸지 마세요.

## 릴리스

1. `apps/extension/package.json`의 `version`을 올립니다.
2. 같은 번호로 태그를 올립니다. 예: `git tag v1.0.0 && git push origin v1.0.0`
3. GitHub Actions가 설치용 zip을 릴리스에 붙입니다.
