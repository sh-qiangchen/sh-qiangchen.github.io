"""Fetch an author's public citation counts through SerpApi."""

import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen


def count(value):
    if isinstance(value, str) and re.fullmatch(r"[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+", value):
        value = int(value.replace(",", ""))
    if type(value) is not int or not 0 <= value <= 2**53 - 1:
        raise ValueError("Invalid citation count")
    return value


def citation_snapshot(payload):
    if payload.get("error"):
        raise ValueError("SerpApi returned an error")
    cited_by = payload["cited_by"]
    metrics = next(row["citations"] for row in cited_by["table"] if "citations" in row)
    total = count(metrics["all"])
    by_year = {}
    for point in cited_by.get("graph", []):
        year = count(point["year"])
        if not 1900 <= year <= 9999 or year in by_year:
            raise ValueError("Invalid citation year")
        by_year[year] = count(point["citations"])

    return {
        "total": total,
        "yearly": [
            {"year": year, "citations": by_year[year]}
            for year in sorted(by_year)
        ],
        "updatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }


def main(output):
    api_key = os.environ.get("SERPAPI_API_KEY")
    if not api_key:
        raise SystemExit("Set the SERPAPI_API_KEY repository secret before syncing.")
    parameters = urlencode({
        "engine": "google_scholar_author",
        "author_id": os.environ["SCHOLAR_AUTHOR_ID"],
        "hl": "en",
        "api_key": api_key,
    })

    try:
        with urlopen("https://serpapi.com/search.json?" + parameters, timeout=30) as response:
            payload = json.load(response)
        snapshot = citation_snapshot(payload)
    except (AttributeError, KeyError, OSError, StopIteration, TypeError, ValueError):
        raise SystemExit("Citation fetch failed. No public snapshot was replaced.") from None

    Path(output).write_text(json.dumps(snapshot, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1])
