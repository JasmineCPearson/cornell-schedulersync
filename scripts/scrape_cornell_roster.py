#!/usr/bin/env python3
from __future__ import annotations

import json
import re
import sys
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from html import unescape
from pathlib import Path
from typing import Iterable
from urllib.request import Request, urlopen

BASE_URL = "https://classes.cornell.edu/browse/roster/FA26"
OUTPUT_PATH = Path("src/constants/cornellRoster.fa26.json")
USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/136.0.0.0 Safari/537.36"
)

SUBJECT_PATTERN = re.compile(
    r'<li class="browse-subjectcode"><a id="brw-subj-code-([^"]+)" '
    r'href="/browse/roster/FA26/subject/[^"]+"[^>]*>\1</a></li>\s*'
    r'<li class="browse-subjectdescr"><a [^>]*>([^<]+)</a></li>',
    re.S,
)

COURSE_PATTERN = re.compile(
    r'<div class="node" role="region" aria-label="Course [^"]+"[^>]*?'
    r'data-subject="([^"]+)"[^>]*?'
    r'data-catalog-nbr="([^"]+)"[^>]*?>.*?'
    r'<div class="title-subjectcode">([^<]+)</div>\s*'
    r'<div class="title-coursedescr"><a [^>]*href="([^"]+)"[^>]*>(.*?)</a></div>',
    re.S,
)


@dataclass(frozen=True)
class SubjectEntry:
    code: str
    description: str


def clean_text(value: str) -> str:
    without_tags = re.sub(r"<[^>]+>", " ", value)
    collapsed = re.sub(r"\s+", " ", without_tags)
    return unescape(collapsed).strip()


def slugify(value: str) -> str:
    normalized = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return normalized or "course"


def fetch(url: str) -> str:
    request = Request(url, headers={"User-Agent": USER_AGENT})
    with urlopen(request, timeout=60) as response:
        return response.read().decode("utf-8", errors="replace")


def parse_subjects(html: str) -> list[SubjectEntry]:
    subjects: list[SubjectEntry] = []
    for match in SUBJECT_PATTERN.finditer(html):
        # The Cornell landing page repeats subject code in the href and anchor text.
        subjects.append(
            SubjectEntry(
                code=clean_text(match.group(1)),
                description=clean_text(match.group(2)),
            )
        )
    return subjects


def parse_courses(html: str, subject: SubjectEntry) -> Iterable[dict[str, str]]:
    seen: set[tuple[str, str]] = set()
    for match in COURSE_PATTERN.finditer(html):
        subject_code = clean_text(match.group(1))
        catalog_number = clean_text(match.group(2))
        code = clean_text(match.group(3))
        relative_url = clean_text(match.group(4))
        title = clean_text(match.group(5))

        if not code or not title:
            continue

        key = (code, title)
        if key in seen:
            continue
        seen.add(key)

        absolute_url = (
            relative_url
            if relative_url.startswith("http")
            else f"https://classes.cornell.edu{relative_url}"
        )
        yield {
            "id": f"{subject_code}_{catalog_number}_{slugify(title)}",
            "code": code,
            "title": title,
            "subject": subject.code,
            "subjectDescription": subject.description,
            "url": absolute_url,
        }


def main() -> int:
    landing_html = fetch(BASE_URL)
    subjects = parse_subjects(landing_html)
    if not subjects:
        print("Could not find subjects on the Cornell roster landing page.", file=sys.stderr)
        return 1

    all_courses: dict[tuple[str, str], dict[str, str]] = {}
    for index, subject in enumerate(subjects, start=1):
        subject_url = f"{BASE_URL}/subject/{subject.code}"
        print(f"[{index:03d}/{len(subjects):03d}] {subject.code}", flush=True)
        subject_html = fetch(subject_url)
        for course in parse_courses(subject_html, subject):
            all_courses[(course["code"], course["title"])] = course
        time.sleep(0.03)

    sorted_courses = sorted(
        all_courses.values(),
        key=lambda course: (course["code"], course["title"]),
    )
    payload = {
        "roster": "FA26",
        "sourceUrl": BASE_URL,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "subjectCount": len(subjects),
        "courseCount": len(sorted_courses),
        "courses": sorted_courses,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n")
    print(
        f"Wrote {len(sorted_courses)} courses from {len(subjects)} subjects to {OUTPUT_PATH}",
        flush=True,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
