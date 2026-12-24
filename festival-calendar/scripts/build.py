#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
FESTA CAL — 데이터 검증 & 정적 빌드 스크립트 (외부 패키지 없음, Python 3.8+)

하는 일
  1. data/festivals.json, data/partners.json 스키마 검증 (--check 로 검증만 가능)
  2. data/festivals.data.js, data/partners.data.js 생성 (index.html 이 file:// 에서도 동작하도록)
  3. index.html 의 BUILD:JSONLD / BUILD:STATIC 마커 사이에 SEO 콘텐츠(JSON-LD, noscript 목록) 주입
  4. sitemap.xml, robots.txt 갱신

사용법
  python3 scripts/build.py                     # 검증 + 빌드
  python3 scripts/build.py --check             # 검증만 (오류가 있으면 exit code 1)
  python3 scripts/build.py --site-url https://내도메인.com
"""
import argparse
import datetime
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FESTIVALS_JSON = ROOT / "data" / "festivals.json"
PARTNERS_JSON = ROOT / "data" / "partners.json"
INDEX_HTML = ROOT / "index.html"
SITEMAP = ROOT / "sitemap.xml"
ROBOTS = ROOT / "robots.txt"
DEFAULT_SITE_URL = "https://minsuk6474-tech.github.io/festival-calendar"

CATEGORIES = {"축제", "전시", "해맞이", "무료체험", "야간빛축제"}
THEME_IDS = {"festa", "food", "flower", "light", "culture", "sunrise", "art", "show", "experience"}
REQUIRED_FIELDS = ["id", "province", "category", "title", "start", "end", "dateText",
                   "venue", "fee", "sourceName", "sourceUrl", "verifiedAt", "themes"]
ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
SLUG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
# 공개 사이트에 절대 나오면 안 되는 문자열 (개인·회사 정보)
FORBIDDEN = ["민석", "코리아트레이드", "KTC", "ktcltd", "minsuk", "010-5385", "5385-6474"]


def validate(data, partners):
    errors, warnings = [], []
    meta = data.get("meta", {})
    events = data.get("events", [])
    if not isinstance(events, list) or not events:
        errors.append("events 배열이 비어 있습니다.")
        return errors, warnings

    updated_at = meta.get("updated_at", "")
    today = parse_iso(updated_at) if ISO_DATE.match(updated_at) else None
    if today is None:
        warnings.append("meta.updated_at 이 YYYY-MM-DD 형식이 아닙니다.")

    seen = set()
    for i, e in enumerate(events):
        label = "[%d] %s" % (i, e.get("id", "(id 없음)"))
        for f in REQUIRED_FIELDS:
            if f not in e or e[f] in (None, "", []):
                # start 는 상시 전시라 null 허용
                if f == "start" and e.get("id") and "start" in e:
                    continue
                errors.append("%s: 필수 필드 '%s' 누락" % (label, f))
        eid = e.get("id", "")
        if eid in seen:
            errors.append("%s: id 중복" % label)
        seen.add(eid)
        if eid and not SLUG.match(eid):
            errors.append("%s: id 는 영문 소문자·숫자·하이픈만 허용" % label)
        if e.get("category") not in CATEGORIES:
            errors.append("%s: category '%s' 허용 값 아님" % (label, e.get("category")))
        for t in e.get("themes", []):
            if t not in THEME_IDS:
                errors.append("%s: theme '%s' 허용 값 아님" % (label, t))
        for k in ("start", "end"):
            v = e.get(k)
            if v is None and k == "start":
                continue
            if not ISO_DATE.match(str(v)):
                errors.append("%s: %s 는 YYYY-MM-DD" % (label, k))
        s, en = e.get("start"), e.get("end")
        if s and en and ISO_DATE.match(s) and ISO_DATE.match(en) and en < s:
            errors.append("%s: end 가 start 보다 앞섬" % label)
        if today and en and ISO_DATE.match(en):
            try:
                if (parse_iso(en) - today).days < -60:
                    warnings.append("%s: 종료일(%s)이 기준일보다 60일 이상 지남 — 삭제/갱신 검토" % (label, en))
            except ValueError:
                pass
        url = e.get("sourceUrl", "")
        if not (url.startswith("http://") or url.startswith("https://")):
            errors.append("%s: sourceUrl 은 http(s) URL 이어야 함" % label)
        for bad in FORBIDDEN:
            if bad in json.dumps(e, ensure_ascii=False):
                errors.append("%s: 공개 금지 문자열 '%s' 포함" % (label, bad))
        lat, lng = e.get("lat"), e.get("lng")
        if lat is not None and not (33 <= float(lat) <= 39):
            errors.append("%s: lat 범위 이상 (%s)" % (label, lat))
        if lng is not None and not (124 <= float(lng) <= 132):
            errors.append("%s: lng 범위 이상 (%s)" % (label, lng))

    items = (partners or {}).get("items", [])
    if not items:
        errors.append("partners.json items 가 비어 있습니다.")
    pids = set()
    for it in items:
        pid = it.get("id", "")
        if pid in pids:
            errors.append("partners: id 중복 (%s)" % pid)
        pids.add(pid)
        for f in ("id", "emoji", "title", "desc", "tags", "cta", "url"):
            if f not in it:
                errors.append("partners[%s]: 필드 '%s' 누락" % (pid, f))
        if it.get("url") and not re.match(r"^https?://", it["url"]):
            errors.append("partners[%s]: url 은 빈 문자열 또는 http(s) URL" % pid)
    return errors, warnings


def parse_iso(s):
    return datetime.date.fromisoformat(s)


def write_js(path: Path, var_name: str, payload):
    text = (
        "/* 자동 생성 파일 — data/*.json 을 수정한 뒤 scripts/build.py 를 실행하세요. 직접 편집하지 마세요. */\n"
        "window.%s = %s;\n" % (var_name, json.dumps(payload, ensure_ascii=False, indent=2))
    )
    path.write_text(text, encoding="utf-8")


def build_jsonld(data, site_url):
    meta = data.get("meta", {})
    events = data.get("events", [])
    items = []
    pos = 0
    for e in events:
        if not e.get("start"):
            continue
        pos += 1
        ev = {
            "@type": "Event",
            "name": e["title"],
            "startDate": e["start"],
            "endDate": e.get("end") or e["start"],
            "eventStatus": "https://schema.org/EventScheduled",
            "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
            "location": {
                "@type": "Place",
                "name": e.get("venue") or e.get("province"),
                "address": {
                    "@type": "PostalAddress",
                    "streetAddress": e.get("addr", ""),
                    "addressRegion": e.get("province", ""),
                    "addressCountry": "KR",
                },
            },
            "url": e.get("sourceUrl"),
            "description": "%s · %s · %s · 입장료: %s" % (
                e.get("category", ""), e.get("venue", ""), e.get("dateText", ""), e.get("fee", ""),
            ),
        }
        items.append({"@type": "ListItem", "position": pos, "item": ev})
    obj = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "name": meta.get("title", "전국 지역 축제 캘린더"),
        "description": meta.get("source_note", ""),
        "url": site_url + "/",
        "dateModified": meta.get("updated_at", ""),
        "numberOfItems": len(items),
        "itemListElement": items,
    }
    body = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return '<script type="application/ld+json">\n%s\n</script>' % body


def build_static(data):
    events = data.get("events", [])
    by_month = {}
    for e in events:
        ym = (e.get("start") or e.get("end") or "")[:7]
        by_month.setdefault(ym, []).append(e)
    parts = []
    for ym in sorted(by_month):
        y, m = ym.split("-")
        parts.append("<h3>%s년 %d월 (%d건)</h3>\n<ul>" % (y, int(m), len(by_month[ym])))
        for e in by_month[ym]:
            period = e.get("dateText") or ("%s ~ %s" % (e.get("start") or "상시", e.get("end") or ""))
            parts.append(
                "  <li><strong>%s</strong> — %s · %s %s · %s · 입장료: %s · "
                '<a href="%s" rel="noopener noreferrer">공식 안내</a></li>'
                % (e["title"], period, e.get("province", ""), e.get("district", ""),
                   e.get("venue", ""), e.get("fee", ""), e.get("sourceUrl", ""))
            )
        parts.append("</ul>")
    return "\n".join(parts)


def inject_between(html, start_marker, end_marker, content):
    pattern = re.compile(re.escape(start_marker) + r".*?" + re.escape(end_marker), re.S)
    if not pattern.search(html):
        raise RuntimeError("index.html 에서 마커를 찾지 못했습니다: %s / %s" % (start_marker, end_marker))
    block = start_marker + "\n" + content + "\n" + end_marker
    return pattern.sub(lambda _m: block, html, count=1)


def write_sitemap(data, site_url):
    meta = data.get("meta", {})
    lastmod = meta.get("updated_at", datetime.date.today().isoformat())
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        "  <url>\n"
        "    <loc>%s/</loc>\n"
        "    <lastmod>%s</lastmod>\n"
        "    <changefreq>daily</changefreq>\n"
        "    <priority>1.0</priority>\n"
        "  </url>\n"
        "</urlset>\n" % (site_url.rstrip("/"), lastmod)
    )
    SITEMAP.write_text(xml, encoding="utf-8")


def write_robots(site_url):
    txt = (
        "User-agent: *\n"
        "Allow: /\n"
        "\n"
        "Sitemap: %s/sitemap.xml\n" % site_url.rstrip("/")
    )
    ROBOTS.write_text(txt, encoding="utf-8")


def main():
    ap = argparse.ArgumentParser(description="FESTA CAL 데이터 검증 및 정적 빌드")
    ap.add_argument("--check", action="store_true", help="검증만 하고 파일을 쓰지 않음")
    ap.add_argument("--site-url", default=DEFAULT_SITE_URL, help="배포 도메인 (기본: %s)" % DEFAULT_SITE_URL)
    args = ap.parse_args()
    site_url = args.site_url.rstrip("/")

    try:
        data = json.loads(FESTIVALS_JSON.read_text(encoding="utf-8"))
        partners = json.loads(PARTNERS_JSON.read_text(encoding="utf-8"))
    except Exception as e:  # noqa: BLE001
        print("JSON 파싱 실패:", e)
        return 1

    errors, warnings = validate(data, partners)
    for w in warnings:
        print("경고:", w)
    if errors:
        for e in errors:
            print("오류:", e)
        print("\n검증 실패: 오류 %d건" % len(errors))
        return 1
    print("검증 통과: 축제 %d개, 준비물 %d개" % (len(data["events"]), len(partners["items"])))

    if args.check:
        return 0

    write_js(ROOT / "data" / "festivals.data.js", "FESTIVALS_DATA", data)
    write_js(ROOT / "data" / "partners.data.js", "PARTNERS_DATA", partners)

    html = INDEX_HTML.read_text(encoding="utf-8")
    html = inject_between(html, "<!-- BUILD:JSONLD:START -->", "<!-- BUILD:JSONLD:END -->", build_jsonld(data, site_url))
    html = inject_between(html, "<!-- BUILD:STATIC:START -->", "<!-- BUILD:STATIC:END -->", build_static(data))
    INDEX_HTML.write_text(html, encoding="utf-8")

    write_sitemap(data, site_url)
    write_robots(site_url)

    by_month = {}
    by_cat = {}
    for e in data["events"]:
        ym = (e.get("start") or e.get("end") or "미정")[:7]
        by_month[ym] = by_month.get(ym, 0) + 1
        by_cat[e["category"]] = by_cat.get(e["category"], 0) + 1
    print("빌드 완료 → data/festivals.data.js, data/partners.data.js, index.html(JSON-LD·정적 목록), sitemap.xml, robots.txt")
    print("분류:", ", ".join("%s %d" % (k, v) for k, v in sorted(by_cat.items())))
    print("시작월:", ", ".join("%s %d" % (k, v) for k, v in sorted(by_month.items())))
    return 0


if __name__ == "__main__":
    sys.exit(main())
