# website
Knowledge-Graph-Errorlog 웹 페이지 — 기출비급 소개 메인페이지

React + Vite + Tailwind CSS v4, 패키지 매니저는 pnpm.

## 실행

```sh
pnpm install
pnpm dev       # 개발 서버
pnpm build     # dist/ 에 배포용 빌드
pnpm preview   # 빌드 결과 미리보기
```

## 페이지
| 주소 | 내용 |
|---|---|
| `/` | 랜딩 (카피 4판) |
| `/pass` | 기출비급패스 — 과목 탭 + 상품 진열 |
| `/pass/:id` | 상품 상세 (`pass-3`, `prob`, `algebra`, `calc`) |
| `/checkout/:id` | 주문·결제 — 로그인 필요, 서버가 주문(금액)을 만들고 토스페이먼츠 결제위젯을 연다 |
| `/checkout/success` · `/checkout/fail` | 결제창에서 돌아오는 곳. 성공이면 서버가 승인하고 교재가 열린다 |
| `/login` · `/signup` · `/auth/kakao/callback` · `/auth/naver/callback` · `/auth/google/callback` | 앱과 같은 소셜 로그인(카카오·구글·애플, 네이버는 숨김), 웹 가입 마무리(약관·닉네임) |
| `/me` | 내 정보 — 계정(닉네임·응시·로그인 방법), 가진 교재, 선택 동의, 로그아웃 (보기만. 바꾸기·계정 삭제는 앱에서) |
| `/admin` | 운영자 콘솔: 대시보드, AI·콘텐츠 분석, 회원·결제 관리, 고객센터 문의, 오류 신고, 이벤트 코드, 미승인 콘텐츠(강의 승인), 운영 설정. 서버의 `ADMIN_ACCOUNT_EMAILS`에 등록된 구글 계정으로 다시 로그인하고 `GET /api/v1/admin/me` 확인을 통과해야 한다. 대화를 고르면 연락처와 글을 조회한다. 서버 주소가 비어 있고 개발 모드 또는 `VITE_ADMIN_DEMO=1`인 경우에만 시연 데이터를 사용한다. |
| `/terms` · `/privacy` · `/refund` | 이용약관·개인정보 처리방침·환불·배송 정책 (앱도 이 주소를 연다). 법률 검토 전 초안 |

- 상품·가격은 `src/data/products.ts`, 색은 `src/index.css`의 `@theme`, 로고는 `src/components/Logo.tsx` 한 곳에서 바꾼다 (지금은 모두 임시).
- 배포: `main`에 머지하면 Vercel이 자동 배포한다 (https://www.bigeup.com — `bigeup-web.vercel.app`은 여기로 보낸다. 로그인·서버 호출은 www.bigeup.com만 허용돼 있다). PR마다 미리보기 주소도 생긴다.
- 주소가 여러 개인 SPA라 `vercel.json`에서 모든 경로를 `index.html`로 돌려준다.

## 관리자 화면 연동 확인

개발 서버에서 로그인을 허용한 주소를 사용한다. 테스트 전용 계정과 가상 문의 내용만 쓴다. 웹훅이 설정된 서버는 문의·신고를 접수하면 알림을 보낸다.

1. 일반 회원으로 `/admin`에 접근했을 때 권한 안내가 뜨고 문의·신고 목록이 요청되지 않는지 확인한다.
2. 등록된 운영자 계정으로 다시 로그인한다. 테스트 학생으로 앱에서 문의를 보내고 운영자 웹에서 해당 대화를 선택한다. 선택 전에는 상세 글·연락처를 조회하지 않아야 한다.
3. 운영자 답장을 보낸 뒤 학생 앱의 대화, 읽음 표시와 웹의 대기 수를 확인한다. 운영 시간 밖에는 연락처 양식과 첫 자동 안내도 확인한다.
4. 테스트 학생이 접수한 신고를 처리한 뒤 전체 목록에서 되돌리고 미처리 목록에 다시 나타나는지 확인한다.
5. 운영자 권한이 해제되어 서버가 403을 반환하면 열려 있던 대화와 연락처도 사라져야 한다.

## 강의 미리보기 (앱 연동)

`/admin`의 미승인 콘텐츠는 앱의 미리보기 화면을 iframe으로 열어 학생 화면과 똑같이 보여 준다. 주소는 `VITE_LECTURE_PREVIEW_URL`이다. 앱이 강의를 그렸다고 알려야 승인 버튼이 켜진다. 서버 API는 backend `docs/콘텐츠-API.md` "강의 승인"에 있다.

기기 크기(태블릿 가로 1180×820, 태블릿 세로 820×1180, 휴대폰 390×844)를 고르면 iframe을 그 픽셀 크기로 만들고 창에 맞게 통째로 줄인다. 앱이 보는 화면 크기가 실제 기기와 같아서 줄바꿈과 배치도 같다.

두 화면은 `postMessage`로만 이야기하고, 서로 상대 주소(origin)를 확인한다. 로그인 정보는 넘기지 않는다.

1. 앱 → 어드민 `{ source: 'bigeup-lecture-preview', type: 'ready' }`: 앱이 뜨면 보낸다.
2. 어드민 → 앱 `{ source: 'bigeup-admin', type: 'show', version: 1, id, kind, title, bundle, script, visuals, clips, original }`
   - `kind`는 `concept`, `problem`(문제 읽기), `solution`(해설). `script`는 앱 `parseScript`가 받는 모양이고 그 안의 `kind`는 `concept`이나 `problem`이다.
   - `visuals`는 studio 도형 또는 null, `clips`는 재생 순서대로 `{ id: 조각 이름, url, ms }`. `url`은 한 시간 뒤 막힌다.
   - `original`은 왼쪽 칸에 보일 교재 원문 `{ edition, content, figures }` 또는 null이다. `content`는 앱의 `ContentFile` 모양으로 그 문항이나 개념 하나만 들어 있고, `figures`는 `setDownloadedOriginals`의 열쇠(`<zip 이름>/<경로>`)마다 `data:` 주소다.
3. 앱 → 어드민 `{ source: 'bigeup-lecture-preview', type: 'shown', bundle }`: 모두 그릴 수 있을 때만 보낸다. 모르는 도형이 있거나 대본이 틀리면 `{ …, type: 'error', bundle, message }`를 보낸다.

## 결제·로그인 설정 (`.env.example`)
- `VITE_API_BASE_URL`: 백엔드 주소. 결제 API는 backend `docs/결제-API.md`, 로그인은 `docs/로그인-API.md`
- `VITE_GOOGLE_CLIENT_ID` · `VITE_APPLE_SERVICES_ID` · `VITE_KAKAO_REST_KEY`: 없으면 그 로그인 버튼이 안 보인다. 서버 `GOOGLE_CLIENT_IDS` · `APPLE_CLIENT_IDS` · `KAKAO_APP_KEYS`(+`KAKAO_REST_API_KEY`, `KAKAO_WEB_REDIRECT_URIS`)와 짝을 맞춘다
- `VITE_REVIEW_LOGIN=1`: 로그인 화면에 '아이디로 로그인'(결제사 심사용 테스트 계정). 아이디·비밀번호는 서버 설정에만 있다(backend `docs/로그인-API.md` 12). 심사가 끝나면 `.env.production`에서 비운다
- `VITE_DEV_LOGIN=1`: 개발 서버 전용 로그인 버튼 (운영 빌드에 넣지 않는다)
- 운영 빌드 기본값은 `.env.production`에 있다 (서버 주소 = 개발 서버, 구글 클라이언트 ID). Vercel 환경 변수에 같은 이름을 넣으면 그 값이 이긴다
- 토스 클라이언트 키는 넣지 않는다 — 서버가 주문과 함께 준다 (서버 시크릿 키와 짝). 시크릿 키는 웹에 절대 두지 않는다
- 사업자 정보·이용 기간은 `src/data/company.ts` 한 곳

## 참고
- 3문제 맛보기 버튼은 아직 "준비 중" 안내 창만 띄운다.
- Node 버전은 `package.json`의 `volta`로 고정한다(22.23.4).
  Volta 전역 pnpm이 Node 22.11에 묶여 있으면 `pnpm install` 때 빌드 도구(rolldown)의 바이너리가 빠져 빌드가 실패한다.
  그때는 `VOLTA_FEATURE_PNPM=1 pnpm install` 로 설치한다.
