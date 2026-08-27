# 인스타그램 댓글 키워드 → DM 자동발송 시스템

댓글에 등록된 키워드가 포함되면 Meta 공식 **Private Replies API**로 DM을 자동 발송합니다.

## 실행 전 필수: Meta 설정

이 코드는 완성되어 있지만, 본인 Instagram/Meta 계정에서 아래 설정을 직접 완료해야 실제로 동작합니다. Claude가 대신 로그인해서 처리할 수 없는 부분입니다.

### 1단계: 계정 준비
1. 인스타그램 계정을 **비즈니스 또는 크리에이터 계정**으로 전환
2. 해당 계정을 **Facebook 페이지**와 연동

### 2단계: Meta 개발자 앱 생성
1. [developers.facebook.com](https://developers.facebook.com) 접속 → 앱 생성
2. 앱에 "Instagram" 제품 추가
3. 아래 권한 신청:
   - `instagram_business_manage_comments` (또는 `instagram_manage_comments`)
   - `instagram_business_basic` (또는 `instagram_basic`)
   - `pages_read_engagement`
4. 개발 모드에서는 앱에 Admin/Developer/Tester로 등록된 계정으로만 테스트 가능합니다. **실제 일반 사용자 대상으로 운영하려면 Meta App Review 심사를 통과해야 합니다.** 심사에는 기능 사용 화면을 담은 스크린캐스트 제출이 필요하고, 수일~수주가 걸릴 수 있습니다.

### 3단계: 액세스 토큰 및 계정 ID 확보
1. Graph API Explorer 또는 앱 대시보드에서 `IG_USER_ID`(인스타그램 비즈니스 계정 숫자 ID) 확인
2. `PAGE_ACCESS_TOKEN`(페이지 액세스 토큰) 발급 — 장기 토큰으로 교환해서 사용 권장

### 4단계: 서버 배포 및 웹훅 등록
1. 이 프로젝트를 배포 (Render, Railway, Fly.io 등 HTTPS 지원되는 곳이면 어디든 가능)
2. Meta 앱 설정에서 웹훅 콜백 URL을 `https://내도메인/webhook`으로 등록, Verify Token은 `.env`의 `VERIFY_TOKEN`과 동일하게 입력
3. `comments` 필드 구독:
   ```
   POST https://graph.facebook.com/v21.0/{PAGE_ID}/subscribed_apps?subscribed_fields=comments
   ```

## 로컬 설치 및 실행

```bash
npm install
cp .env.example .env   # 이후 .env 파일에 실제 값 입력
npm start
```

## 키워드/발송 내용 설정

`config/keywords.json`을 편집합니다. 코드 수정 없이 이 파일만 바꾸면 됩니다.

```json
[
  { "keyword": "정보", "message": "안녕하세요! 요청하신 정보 안내드립니다: https://example.com" },
  { "keyword": "가격", "message": "가격표는 여기서 확인하실 수 있어요: https://example.com/price" }
]
```

- `keyword`: 댓글에 이 단어가 포함되면 반응합니다 (부분 일치, 대소문자 무시).
- `message`: 발송할 DM 본문. 링크는 그대로 URL 텍스트로 넣으면 됩니다.
- 여러 키워드를 배열에 계속 추가하면 됩니다.

## 이 코드가 반영한 위험 대응 (i-boss 기사 기준)

| 위험 요소 | 대응 |
|---|---|
| 동일/유사 메시지 단시간 반복 발송 시 스팸 간주 | `ANTHROPIC_API_KEY` 설정 시 매 발송마다 Claude가 문구를 자연스럽게 변형 (`lib/messageVariation.js`) |
| 짧은 시간 내 급증하는 발송량 → 스팸 탐지 | 발신자별 1시간 쿨다운 + 시간당 전체 발송 상한 (`lib/rateLimiter.js`, 기본 시간당 50건, `.env`의 `MAX_PER_HOUR`로 조절) |
| 댓글당 중복 발송 시 정책 위반 | 발송 완료된 댓글 ID를 기록해 재발송 차단 (`lib/storage.js`), Meta 정책상 어차피 댓글당 1회만 허용됨 |
| 여러 자동화 프로그램 중복 사용 시 충돌 | 이 시스템 외 다른 인스타그램 자동화 툴(ManyChat 등)과 **동시에** 같은 계정에 연결하지 마세요 |

추가 권장사항 (i-boss 기사 기준):
- 처음 운영 시작할 때는 `.env`의 `MAX_PER_HOUR`를 10~20 정도로 낮게 설정해 계정 상태를 지켜본 뒤 서서히 올리세요.
- Meta 정책상 DM은 **댓글 작성 후 7일 이내**에만 발송 가능하고, **댓글당 1회**로 제한됩니다.
- 팔로우하지 않은 사용자에게 보낸 DM은 상대방의 "메시지 요청" 폴더로 분류되어 확인이 늦어지거나 안 될 수 있습니다. API로 우회할 수 없는 Instagram 자체 정책입니다.

## 파일 구조

```
server.js                 웹훅 수신 및 발송 로직
lib/matcher.js             댓글 텍스트-키워드 매칭
lib/rateLimiter.js         쿨다운 및 시간당 발송 상한
lib/storage.js             댓글별 발송 여부 기록 (중복 방지)
lib/messageVariation.js    Claude API로 문구 자연스럽게 변형 (선택)
config/keywords.json       키워드-발송메시지 매핑 (직접 편집)
.env.example               환경변수 템플릿
```
