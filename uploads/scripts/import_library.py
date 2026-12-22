"""Run with openpyxl installed: python scripts/import_library.py DIRECTORY.
Build the reviewed deployment snapshot. No database access is required.
"""
import json
import sys
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

from openpyxl import load_workbook

INPUTS = [
    ("combined_folklore_150", "Combined Folklore", 150),
    ("folk_stories_real_links", "Folk Stories", 100),
]
HEADERS = ("ID", "Zone", "Story / Resource", "City / Place", "State / Region", "Country", "Type", "Link")
ZONES = {
    "Europe": 50, "Americas": 25, "East Asia": 23, "Southeast Asia & Oceania": 18,
    "Middle East & Central Asia": 11, "Africa": 11, "Africa & Middle East": 7,
    "Mongolia & Central Asia": 4, "Arctic & Steppe": 1, "Out of India": 42,
    "North India": 31, "South India": 27,
}


def extract(directory):
    resources = []
    for source, sheet, size in INPUTS:
        book = load_workbook(directory / (source + ".xlsx"))
        rows = iter(book[sheet].rows)
        if tuple(c.value for c in next(rows)) != HEADERS:
            raise ValueError(f"Unexpected columns in {sheet}")
        seen = set()
        for row in rows:
            number, *fields = [c.value for c in row]
            if (sheet == "Combined Folklore" and str(number).startswith("▼▼▼  FROM HERE:")
                    and all(x is None for x in fields)):
                continue
            if (type(number) is not int or number in seen or
                    not all(isinstance(x, str) and x.strip() for x in fields)):
                raise ValueError(f"Invalid or repeated entry at {sheet} {row[0].coordinate}")
            seen.add(number)
            zone, title, city, region, country, kind, link = fields
            url = urlsplit(link)
            if (url.scheme not in ("http", "https") or not url.hostname or url.username
                    or link.strip() != link or (row[-1].hyperlink and row[-1].hyperlink.target != link)):
                raise ValueError(f"Invalid or ambiguous link in {sheet} {number}")
            resources.append(dict(id=f"{source}:{number}", source=source, original_id=number,
                                  zone=zone, title=title, city=city, region=region,
                                  country=country, type=kind, link=link))
        if seen != set(range(1, size + 1)):
            raise ValueError(f"Unexpected IDs in {sheet}")
    if Counter(r["zone"] for r in resources) != ZONES:
        raise ValueError("Review zone totals before updating the snapshot")
    return sorted(resources, key=lambda r: list(ZONES).index(r["zone"]))


if __name__ == "__main__":
    data = extract(Path(sys.argv[1]))
    target = Path(__file__).resolve().parents[1] / "backend" / "library.json"
    target.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")
    print(f"Validated {len(data)} resources across {len(ZONES)} zones")
