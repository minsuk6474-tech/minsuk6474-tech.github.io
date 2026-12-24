# FESTA CAL — 전국 지역 축제 캘린더 (2호 공개 웹툴)

2026년 12월 ~ 2027년 5월 전국 17개 시·도 **247개 축제·전시·해맞이·빛축제** 일정을 월별·시도별·분류별·테마별로 찾아보는 무료 정적 웹사이트입니다.
설치 없이 브라우저에서 바로 열리며, GitHub Pages 하위 폴더로 배포됩니다.

- **라이브 주소**: https://minsuk6474-tech.github.io/festival-calendar/
- **대문 허브**: https://minsuk6474-tech.github.io/ (K-TOOLS HUB)
- **저장소**: `minsuk6474-tech/minsuk6474-tech.github.io` (user-site) 하위 `festival-calendar/` 폴더
- **데이터 기준일**: 2026-12-23 (원천 데이터: `apps-in-toss/my-town-festival/src/data.js` 의 검증 완료 247건)

## 주요 기능

- **검색**: 축제명·지역·장소·주소·설명·테마 키워드 다중 토큰 검색 (예: `크리스마스`, `울산 야시장`)
- **필터**: 월별(기간 겹침 기준 2026.12~2027.05) · 시·도별(17개) · 분류(축제/야간빛축제/해맞이/전시/무료체험) · 테마(축제·마켓, 먹거리, 꽃·자연, 불빛·야간, 문화·역사, 해맞이·새해, 전시·미술, 공연·음악, 체험·가족) · 무료만 보기 · 종료된 행사 숨기기(기본 켜짐)
- **보기 방식**: 카드 뷰(기본) · 리스트 뷰 · 캘린더 뷰(월간 분포 막대 + 월간 달력 그리드)
- **상세 다이얼로그**: 일정·장소·주소·입장료·설명·출처(공식 안내 링크)·네이버 지도/카카오맵·정보 복사
- **다크/라이트 테마** 자동 전환 + 수동 토글, 모바일 퍼스트 반응형(가로 오버플로 없음)
- **상태**: 진행 중 / 개막 D-day / 종료 D-day / 종료 / 상시 자동 계산 (한국 시간 기준)

## SEO · 수익화

- `title`, `meta description`, `keywords`, Open Graph, Twitter 카드, canonical, JSON-LD(`ItemList` of `Event`, 빌드 시 자동 생성), `<noscript>` 정적 목록, `sitemap.xml`, `robots.txt`
- **구글 애드센스 슬롯 3곳** (주석 플레이스홀더): `index.html` 의 `[광고 슬롯 1]` 상단 배너(`#adTop`), `[광고 슬롯 2]` 중단 배너(`#adMid`), `[광고 슬롯 3]` 하단 배너(`#adBottom`). `<head>` 의 AdSense 스크립트 주석도 같은 방식입니다.
- **쿠팡 파트너스 준비물 6종 자리**: `data/partners.json` — 보조배터리·핫팩·돗자리·접이식 의자·텀블러·우비·셀카봉. 현재 `url` 이 비어 있어 버튼이 `파트너스 링크 준비 중` 으로 표시됩니다. 쿠팡 파트너스에서 축제 준비물 단축 링크를 발급받아 `url` 에 넣고 `python3 scripts/build.py` 를 실행하면 자동으로 활성화됩니다. (기존 `marathon-calendar/data/partners.json` 의 링크는 러닝 준비물 전용이라 재사용하지 않았습니다.)

## 폴더 구조

```
web-tools/festival-calendar/
├── index.html              # 정적 페이지 (BUILD:JSONLD / BUILD:STATIC 마커 포함)
├── css/styles.css          # 다크/라이트 테마 · 반응형 스타일
├── js/app.js               # 바닐라 JS (필터·검색·3가지 뷰·다이얼로그·해시 상태)
├── data/
│   ├── festivals.json      # 원천 데이터 247건 (import_data.py 산출)
│   ├── festivals.data.js   # 빌드 산출 (window.FESTIVALS_DATA)
│   ├── partners.json       # 축제 준비물 6종 (쿠팡 파트너스 링크 자리)
│   └── partners.data.js    # 빌드 산출 (window.PARTNERS_DATA)
├── assets/
│   ├── favicon.svg
│   └── og-cover.png        # 1200x630 Open Graph 이미지
├── scripts/
│   ├── import_data.py      # 미니앱 검증 데이터 → festivals.json (+ 테마 태그)
│   ├── build.py            # 검증 + data.js·JSON-LD·정적 목록·sitemap·robots 생성
│   ├── make_assets.py      # og-cover.png 생성 (PIL)
│   └── qa_screenshot.py    # 로컬 HTTP + Playwright 검증 · 스크린샷
├── preview.png             # 대표 스크린샷 (로컬 검증 산출, 배포 제외)
├── preview/                # 상세 스크린샷 (배포 제외)
├── sitemap.xml · robots.txt · .nojekyll
```

## 빌드 · 검증

```bash
cd web-tools/festival-calendar
python3 scripts/import_data.py      # (데이터 갱신 시) 원천 data.js → data/festivals.json
python3 scripts/build.py            # 검증 + 빌드 (--check 로 검증만)
python3 scripts/make_assets.py      # (OG 이미지 갱신 시) assets/og-cover.png

# 로컬 렌더링·필터·검색·뷰·모바일 반응형 검증 + preview.png 저장
LD_LIBRARY_PATH=/workspace/tmp/lo/syslibs/usr/lib/x86_64-linux-gnu python3 scripts/qa_screenshot.py
```

> 이 환경의 Playwright Chromium(headless shell)은 시스템에 `libnspr4` 등이 없어 `LD_LIBRARY_PATH=/workspace/tmp/lo/syslibs/usr/lib/x86_64-linux-gnu` 를 지정해 실행합니다.

QA 검증 항목 (모두 통과 확인):
- 기본 카드 245개(종료 2건 숨김) · 종료 포함 247개 · 콘솔 에러 0
- 월별(2027-01 → 179개) · 시·도(울산 → 27개) · 분류(야간빛축제 → 50개) · 테마(먹거리 → 27개) · 무료만(124개) · 검색(크리스마스 → 40개)
- 리스트 뷰 245행 · 캘린더 뷰 월 섹션 5개 · 분포 막대 6개 · 분포 막대 클릭으로 월 필터
- 상세 다이얼로그 · 준비물 6종/대기 버튼 6개 · 모바일 390px 가로 오버플로 0px

## 배포

`web-tools/hub/`(저장소 `minsuk6474-tech/minsuk6474-tech.github.io` 체크아웃)의 `festival-calendar/` 하위 폴더에
이 폴더의 배포 파일을 복사한 뒤 커밋·푸시합니다. (`.gitignore` 대상인 `preview/`, `preview.png`, `scripts/`, `.gitignore` 제외 — `scripts/` 에는 개인·회사 정보 차단 검사 목록이 들어 있어 공개 배포하지 않습니다)

```bash
cd web-tools
python3 - <<'EOF'
import shutil
from pathlib import Path
dst = Path('hub/festival-calendar')
if dst.exists(): shutil.rmtree(dst)
shutil.copytree('festival-calendar', dst, ignore=shutil.ignore_patterns(
    '.git', 'preview', 'preview.png', '__pycache__', 'scripts', '.gitignore', '*.pyc'))
EOF
cd hub && git add -A && git commit -m "feat: 2호 웹툴 전국 지역 축제 캘린더 추가" && git push origin main
```

- 커밋 작성자: `minsuk6474-tech` (회사명·실명·연락처·본업 정보 없음)
- 데이터 원칙: 모든 항목은 공개 출처(`sourceUrl`)로 확인된 사실만 수록, 미확인 요금은 `요금 확인 필요 (공식 안내 확인)` 표기. `scripts/build.py` 가 금지 문자열(개인·회사 정보) 포함 여부도 검사합니다.

## 데이터 출처

`apps-in-toss/my-town-festival/docs/SOURCES.md` 참고 — 각 지자체·주최 기관 공식 안내, 문화포털/한국관광공사 TourAPI 기반 공개 목록, 언론 보도를 2026-12-23 기준으로 대조한 247건입니다.
`DEFAULT_REGION` 등 토스 미니앱 전용 설정·코드·문구는 가져오지 않았습니다.
