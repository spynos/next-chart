# NextChart 웹앱

서식에 따라 진료기록을 입력하고 텍스트·파일로 내보내는 정적 웹앱입니다. (Vite + React + TypeScript)

## 실행

```bash
npm install
npm run dev        # 개발 서버 http://127.0.0.1:5173
npm test           # vitest 단위 테스트
npm run typecheck
npm run build      # dist/ 생성
npm run preview    # 빌드 결과 미리보기
```

## 구조

```
src/
  App.tsx                 해시 라우팅(#/, #/fill/:id, #/edit/:id, #/import/:data), 내 서식 상태
  pages/
    Home.tsx              서식 목록 · 새로 만들기 · 가져오기 · 공유
    Fill.tsx              서식 작성 + 내보내기(복사, .txt/.csv/.json)
    Builder.tsx           서식 편집기
    ImportShared.tsx      공유 링크로 받은 서식 확인
  components/FieldInput.tsx   항목 유형별 입력 컨트롤
  lib/
    types.ts              서식 스키마(Template / Section / Field)
    engine.ts             표시 조건, 자동 계산, 값 → 문자열
    export.ts             텍스트 · CSV · JSON 생성, 복사 · 다운로드
    store.ts              내 서식 보관(localStorage), 가져오기 검증, 공유 링크 인코딩
  templates/              기본 제공 서식 (난임 한의진료)
```

## 원칙

- **입력값(진료기록)은 저장하지 않는다.** `Fill`의 입력 상태는 React 메모리에만 있고 서버·localStorage·URL 어디에도 쓰지 않는다. localStorage에는 사용자가 만든 서식과 내보내기 옵션만 저장한다.
- **서식은 순수 데이터(JSON)다.** 외부에서 가져온 서식은 `normalizeTemplate`에서 알려진 속성만 골라 정규화한다. 서식에 코드나 HTML을 넣을 수 없다.

## 서식 스키마 요약

| 항목 유형 (`kind`) | 설명 |
| --- | --- |
| `text` / `textarea` / `number` / `date` | 기본 입력 |
| `radio` / `checks` | 단일 / 복수 선택 (`options`) |
| `group` | 여러 하위 입력칸 묶음 (`subfields`) — 예: 산과력, 혈액검사 |
| `computed` | 자동 계산 (`compute.fn`: `bmi`, `age`, `percent`, `parity`) |

- `showIf: { field, in | notIn }` — 다른 선택 항목의 값에 따라 항목/구획 표시
- `detailOn` + `detailLabel` — 특정 선택지(예: `있음`, `기타`)를 고르면 상세 입력칸 표시
- `code` — 항목 코드(예: `R01`). 텍스트 출력에 선택적으로 표시, CSV 머리글에 포함

새 기본 서식은 `src/templates/`에 `Template` 객체로 추가하고 `templates/index.ts`의 `BUILTIN`에 등록합니다.
