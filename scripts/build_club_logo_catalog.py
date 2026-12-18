"""Download club-mark SVGs with attribution from an open football-logo repository.

Run after `src/export_league_explorer.py`. Unmatched clubs use a neutral initials
badge. Club marks remain trademarks of their respective rights holders.
"""
import hashlib
import json
import re
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "web/public/data"
MEDIA = ROOT / "web/public/club-logos"
API = "https://api.github.com/repos/JoseArroyave/football-logos/contents/logos"
RAW = "https://raw.githubusercontent.com/JoseArroyave/football-logos/refs/heads/main/logos"
REPOSITORY = "https://github.com/JoseArroyave/football-logos"
COUNTRY = {"premier-league": "england", "laliga": "spain"}
ALIASES = {
    "AFC Bournemouth": ["Bournemouth"],
    "Arsenal FC": ["Arsenal"],
    "Aston Villa": ["Aston_Villa"],
    "Brentford FC": ["Brentford"],
    "Brighton & Hove Albion": ["Brighton"],
    "Burnley FC": ["Burnley"],
    "Chelsea FC": ["Chelsea"],
    "Crystal Palace": ["Crystal_Palace"],
    "Everton FC": ["Everton"],
    "Fulham FC": ["Fulham"],
    "Huddersfield Town": ["Huddersfield_Town"],
    "Hull City": ["Hull_City"],
    "Ipswich Town": ["Ipswich"],
    "Leicester City": ["Leicester"],
    "Liverpool FC": ["Liverpool_FC", "Liverpool"],
    "Luton Town": ["Luton_Town"],
    "Manchester City": ["Manchester_City"],
    "Manchester United": ["Manchester_United"],
    "Middlesbrough FC": ["Middlesbrough"],
    "Newcastle United": ["Newcastle"],
    "Norwich City": ["Norwich_City"],
    "Nottingham Forest": ["Nottingham_Forest"],
    "Queens Park Rangers": ["Queens_Park_Rangers", "QPR"],
    "Reading FC": ["Reading"],
    "Sheffield United": ["Sheffield_United"],
    "Southampton FC": ["Southampton"],
    "Stoke City": ["Stoke_City"],
    "Sunderland AFC": ["Sunderland"],
    "Swansea City": ["Swansea_City"],
    "Tottenham Hotspur": ["Tottenham"],
    "Watford FC": ["Watford"],
    "West Bromwich Albion": ["West_Bromwich_Albion", "West_Brom"],
    "West Ham United": ["West_Ham"],
    "Wigan Athletic": ["Wigan_Athletic"],
    "Wolverhampton Wanderers": ["Wolverhampton_Wanderers"],
    "Athletic Bilbao": ["Athletic_Club_Bilbao"],
    "Atlético de Madrid": ["Atletico_Madrid", "Atlético_Madrid"],
    "CA Osasuna": ["Osasuna"],
    "Cádiz CF": ["Cádiz_CF", "Cadiz_CF", "Cádiz"],
    "Celta de Vigo": ["Celta_Vigo", "Celta"],
    "Córdoba CF": ["Córdoba_CF", "Cordoba_CF", "Córdoba"],
    "CD Leganés": ["Leganés", "Leganes"],
    "Deportivo Alavés":  ["Deportivo_Alavés", "Deportivo_Alaves"],
    "Deportivo de La Coruña": ["Deportivo_La_Coruña", "Deportivo_La_Coruna"],
    "Elche CF": ["Elche_CF", "Elche"],
    "FC Barcelona": ["Barcelona"],
    "Getafe CF": ["Getafe_CF", "Getafe"],
    "Girona FC": ["Girona_FC", "Girona"],
    "Granada CF": ["Granada_CF", "Granada"],
    "Levante UD": ["Levante_UD", "Levante"],
    "Málaga CF": ["Málaga_CF", "Malaga_CF", "Málaga"],
    "RCD Espanyol Barcelona": ["Espanyol_Barcelona", "Espanyol"],
    "RCD Mallorca": ["Mallorca"],
    "Rayo Vallecano": ["Rayo_Vallecano"],
    "Real Betis Balompié": ["Real_Betis"],
    "Real Madrid": ["Real_Madrid"],
    "Real Oviedo": ["Real_Oviedo", "Oviedo"],
    "Real Sociedad": ["Real_Sociedad"],
    "Real Valladolid CF": ["Real_Valladolid"],
    "Real Zaragoza": ["Real_Zaragoza"],
    "SD Eibar": ["Eibar"],
    "SD Huesca": ["Huesca"],
    "Sevilla FC": ["Sevilla_FC", "Sevilla"],
    "Sporting Gijón": ["Sporting_Gijón", "Sporting_Gijon"],
    "UD Almería": ["Almería", "Almeria"],
    "UD Las Palmas": ["Las_Palmas"],
    "Valencia CF": ["Valencia_CF", "Valencia"],
    "Villarreal CF": ["Villarreal_CF", "Villarreal"],
}


def request_json(url):
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "FootballTransferAudit/1.0 (asset attribution)", "Accept": "application/vnd.github+json"},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def normalize(value):
    value = value.casefold()
    value = value.replace("á", "a").replace("é", "e").replace("í", "i").replace("ó", "o").replace("ú", "u").replace("ü", "u").replace("ñ", "n").replace("ç", "c")
    return re.sub(r"[^a-z0-9]", "", value)


def main():
    payload = json.loads((DATA / "leagues.json").read_text(encoding="utf-8"))
    clubs = {}
    for league in payload["leagues"]:
        country = COUNTRY[league["id"]]
        for season in league["seasons"]:
            for club in season["clubs"]:
                clubs[str(club["club_id"])] = {
                    "club_id": int(club["club_id"]),
                    "name": club["name"],
                    "country": country,
                }

    file_lists = {}
    for country in set(COUNTRY.values()):
        items = request_json(f"{API}/{country}")
        file_lists[country] = {
            normalize(item["name"][:-4]): item["name"]
            for item in items
            if item.get("name", "").endswith(".svg")
        }

    MEDIA.mkdir(parents=True, exist_ok=True)
    catalog = {
        "clubs": {},
        "players": {},
        "repository": REPOSITORY,
        "repository_license_note": "Repository states assets are free for personal and commercial projects; club marks remain third-party trademarks.",
    }
    unmatched = []
    for club_id, club in clubs.items():
        country = club["country"]
        files = file_lists[country]
        candidates = ALIASES.get(club["name"], [club["name"]])
        file_name = next(
            (files[normalize(candidate)] for candidate in candidates if normalize(candidate) in files),
            None,
        )
        if not file_name:
            # Conservative normalized full-name fallback; no approximate incorrect badge.
            file_name = files.get(normalize(club["name"]))
        if not file_name:
            unmatched.append({"club_id": club["club_id"], "name": club["name"], "country": country})
            continue
        source_url = f"{RAW}/{country}/{urllib.request.pathname2url(file_name)}"
        request = urllib.request.Request(source_url, headers={"User-Agent": "FootballTransferAudit/1.0"})
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                content = response.read()
            if not content or len(content) > 2_000_000 or b"<svg" not in content[:1200].lower():
                unmatched.append({"club_id": club["club_id"], "name": club["name"], "reason": "invalid-svg"})
                continue
            local_name = f"{club_id}.svg"
            (MEDIA / local_name).write_bytes(content)
        except Exception as error:
            unmatched.append({"club_id": club["club_id"], "name": club["name"], "reason": str(error)})
            continue
        catalog["clubs"][club_id] = {
            "name": club["name"],
            "src": f"/club-logos/{local_name}",
            "repository": REPOSITORY,
            "source_page": f"{REPOSITORY}/blob/main/logos/{country}/{urllib.parse.quote(file_name)}",
            "license": "Repository states free for personal and commercial projects",
            "trademark_note": "Club crest remains the property of its rights holder; shown for identification, not endorsement.",
            "sha256": hashlib.sha256(content).hexdigest(),
        }
        time.sleep(0.05)

    catalog_path = DATA / "media-catalog.json"
    catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    report = {
        "club_count": len(clubs),
        "logos_downloaded": len(catalog["clubs"]),
        "fallback_count": len(unmatched),
        "unmatched": unmatched,
        "catalog": str(catalog_path.relative_to(ROOT)),
        "source": REPOSITORY,
    }
    report_path = ROOT / "reports/media/club-logo-coverage.json"
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
