"""Add Commons photos only when Transfermarkt-ID mapping and free licence agree.

The roster exporter supplies player ids/names; the companion WDQS result contains
P2446 (Transfermarkt id) -> P18 (Commons image) mappings. Name-in-file matching is
required as a conservative visual sanity check. Missing/unclear assets use initials.
"""
import concurrent.futures
import html
import json
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "web/public/data"
MEDIA = ROOT / "web/public/player-photos"
LINKS = ROOT / "reports/media/wikidata-player-image-links.json"
USER_AGENT = "FootballTransferAudit/1.0 (attribution for an educational portfolio)"


def normalize(value):
    value = unicodedata.normalize("NFKD", str(value)).encode("ascii", "ignore").decode().casefold()
    return re.sub(r"[^a-z0-9]+", " ", value).strip()


def clean(value):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]*>", " ", str(value or "")))).strip()


def free_license(value):
    value = clean(value)
    if re.search(r"\b(?:NC|ND)\b", value, re.I):
        return False
    return bool(
        re.match(r"^(?:CC0|Public domain|PD-|CC BY(?:-SA)?\s|CC BY(?:-SA)?-\d|GNU Free Documentation License|GFDL)", value, re.I)
    )


def api_json(params):
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    last_error = None
    for attempt in range(5):
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            last_error = error
            if error.code == 429:
                retry_after = error.headers.get("Retry-After")
                delay = int(retry_after) if retry_after and retry_after.isdigit() else 60
                time.sleep(min(max(delay, 2), 120))
            else:
                time.sleep(min(2 ** attempt, 12))
        except Exception as error:
            last_error = error
            time.sleep(min(2 ** attempt, 12))
    raise last_error


def image_title(url):
    filename = urllib.parse.unquote(urlsplit(url).path.rsplit("/", 1)[-1])
    return "File:" + filename.replace("_", " ")


def urlsplit(value):
    return urllib.parse.urlsplit(value)


def main():
    league_data = json.loads((DATA / "leagues.json").read_text(encoding="utf-8"))
    names = {}
    leagues_for_player = {}
    for league in league_data["leagues"]:
        for season in league["seasons"]:
            for club in season["clubs"]:
                for player in club["players"]:
                    pid = str(player["player_id"])
                    names[pid] = player["name"]
                    leagues_for_player.setdefault(pid, set()).add(league["id"])

    links = json.loads(LINKS.read_text(encoding="utf-8"))
    candidate_by_player = {}
    for link in links:
        pid = str(link["tmid"])
        player_name = names.get(pid)
        if not player_name:
            continue
        file_name = urllib.parse.unquote(urlsplit(link["image"]).path.rsplit("/", 1)[-1])
        name_tokens = [token for token in normalize(player_name).split() if len(token) >= 3]
        file_normalized = normalize(file_name)
        if not name_tokens or not all(token in file_normalized for token in name_tokens):
            continue
        candidate_by_player.setdefault(pid, []).append((file_name, link["image"]))

    selected = {}
    for pid, candidates in candidate_by_player.items():
        # Prefer a concise filename likely to be a direct player portrait over event captions.
        selected[pid] = min(candidates, key=lambda item: (len(item[0]), item[0].casefold()))
    titles = list(dict.fromkeys(image_title(url) for _, url in selected.values()))

    metadata_cache = ROOT / "reports/media/commons-player-photo-metadata.json"
    metadata_cache.parent.mkdir(parents=True, exist_ok=True)
    metadata = json.loads(metadata_cache.read_text(encoding="utf-8")) if metadata_cache.exists() else {}
    unresolved = [title for title in titles if title not in metadata]
    batches = [unresolved[start : start + 40] for start in range(0, len(unresolved), 40)]
    for batch_index, title_batch in enumerate(batches, start=1):
        data = api_json(
            {
                "action": "query",
                "titles": "|".join(title_batch),
                "prop": "imageinfo",
                "iiprop": "url|extmetadata|mime|size",
                "iiurlwidth": 128,
                "format": "json",
            }
        )
        metadata.update(
            {
                page.get("title"): page
                for page in data.get("query", {}).get("pages", {}).values()
            }
        )
        metadata_cache.write_text(json.dumps(metadata, ensure_ascii=False), encoding="utf-8")
        print(f"Commons metadata batch {batch_index}/{len(batches)}", flush=True)
        time.sleep(1.2)

    MEDIA.mkdir(parents=True, exist_ok=True)
    catalog_path = DATA / "media-catalog.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8")) if catalog_path.exists() else {"clubs": {}}
    catalog.setdefault("players", {})
    pages_by_filename = {
        normalize(title.removeprefix("File:")): page
        for title, page in metadata.items()
    }
    tasks = []
    for pid, (file_name, _) in selected.items():
        page = pages_by_filename.get(normalize(file_name))
        info = (page or {}).get("imageinfo", [{}])[0]
        ext = info.get("extmetadata", {})
        license_name = clean(ext.get("LicenseShortName", {}).get("value"))
        if not info.get("thumburl") or not free_license(license_name):
            continue
        mime = info.get("mime", "")
        extension = ".png" if mime in ("image/png", "image/svg+xml") else ".jpg"
        local_name = f"{pid}{extension}"
        tasks.append((pid, local_name, page, info, ext, license_name))

    def download(task):
        pid, local_name, page, info, ext, license_name = task
        path = MEDIA / local_name
        if not path.exists():
            request = urllib.request.Request(info["thumburl"], headers={"User-Agent": USER_AGENT})
            try:
                with urllib.request.urlopen(request, timeout=45) as response:
                    image = response.read()
                if not image or len(image) > 500_000:
                    return None
                path.write_bytes(image)
            except Exception:
                return None
        artist = clean(ext.get("Attribution", {}).get("value")) or clean(ext.get("Artist", {}).get("value"))
        return (
            pid,
            {
                "name": names[pid],
                "src": f"/player-photos/{local_name}",
                "source_page": info.get("descriptionurl"),
                "license": license_name,
                "license_url": clean(ext.get("LicenseUrl", {}).get("value")),
                "credit": artist,
                "commons_file": page.get("title"),
                "leagues": sorted(leagues_for_player.get(pid, set())),
            },
        )

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        futures = [pool.submit(download, task) for task in tasks]
        completed = 0
        for future in concurrent.futures.as_completed(futures):
            result = future.result()
            completed += 1
            if result:
                pid, entry = result
                catalog["players"][pid] = entry
            if completed % 100 == 0:
                catalog["player_photo_source"] = "Wikidata P2446/P18 mapping to Wikimedia Commons; image file licence verified with Commons imageinfo."
                catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
                print(f"Saved {completed}/{len(futures)} player-photo entries", flush=True)

    catalog["player_photo_source"] = "Wikidata P2446/P18 mapping to Wikimedia Commons; image file licence verified with Commons imageinfo."
    catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    coverage = {}
    for league in league_data["leagues"]:
        league_ids = {
            str(player["player_id"])
            for season in league["seasons"]
            for club in season["clubs"]
            for player in club["players"]
        }
        found = league_ids.intersection(catalog["players"])
        coverage[league["label"]] = {
            "distinct_players": len(league_ids),
            "licensed_photo_matches": len(found),
            "photo_share": round(len(found) / max(len(league_ids), 1), 4),
        }
    report = {
        "wikidata_image_links": len(links),
        "players_with_name-matched_commons_candidates": len(selected),
        "players_with_verified_free_photos": len(catalog["players"]),
        "coverage_by_league": coverage,
        "unmatched_use_initials": True,
        "source": "Wikidata and Wikimedia Commons; each photo entry retains licence and credit metadata.",
    }
    report_path = ROOT / "reports/media/player-photo-coverage.json"
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
