"""Export season-specific, appearance-backed roster views for PL and La Liga.

The source does not include complete registration lists, so a roster means players
with at least one recorded appearance in a league match during that season.
"""
import hashlib
import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web/public/data/leagues.json"
COMPETITIONS = {"premier-league": "GB1", "laliga": "ES1"}
SEASONS = set(range(2012, 2026))


def records(frame):
    return frame.where(pd.notna(frame), None).to_dict(orient="records")


def main():
    games = pd.read_parquet(ROOT / "data/processed/games.parquet")
    appearances = pd.read_parquet(ROOT / "data/processed/appearances.parquet")
    players = pd.read_parquet(ROOT / "data/processed/players.parquet")
    clubs = pd.read_parquet(ROOT / "data/processed/clubs.parquet")

    game_rows = games.loc[
        games.competition_id.isin(COMPETITIONS.values()) & games.season.isin(SEASONS),
        ["game_id", "competition_id", "season", "home_club_id", "away_club_id"],
    ].copy()
    membership = pd.concat(
        [
            game_rows[["competition_id", "season", "home_club_id"]].rename(
                columns={"home_club_id": "club_id"}
            ),
            game_rows[["competition_id", "season", "away_club_id"]].rename(
                columns={"away_club_id": "club_id"}
            ),
        ],
        ignore_index=True,
    ).drop_duplicates()
    for competition_id in COMPETITIONS.values():
        for season in SEASONS:
            club_count = membership.loc[
                membership.competition_id.eq(competition_id)
                & membership.season.eq(season),
                "club_id",
            ].nunique()
            if club_count != 20:
                raise ValueError(
                    f"Expected 20 clubs for {competition_id} {season}/{season + 1}; got {club_count}"
                )

    match_appearances = appearances.merge(
        game_rows[["game_id", "competition_id", "season"]],
        on=["game_id", "competition_id"],
        how="inner",
        validate="many_to_one",
    )
    match_appearances = match_appearances.loc[
        match_appearances.season.isin(SEASONS)
        & match_appearances.player_club_id.notna()
    ].copy()
    match_appearances = match_appearances.rename(
        columns={"player_club_id": "club_id"}
    )

    stat_cols = ["minutes_played", "goals", "assists", "yellow_cards", "red_cards"]
    aggregates = (
        match_appearances.groupby(
            ["competition_id", "season", "club_id", "player_id"],
            as_index=False,
            dropna=False,
        )
        .agg(
            recorded_appearances=("appearance_id", "count"),
            **{col: (col, "sum") for col in stat_cols},
        )
    )
    aggregates["club_id"] = aggregates.club_id.astype("int64")
    aggregates["player_id"] = aggregates.player_id.astype("int64")

    player_names = players[["player_id", "name"]].drop_duplicates("player_id")
    aggregates = aggregates.merge(
        player_names, on="player_id", how="left", validate="many_to_one"
    )
    club_names = clubs[["club_id", "name"]].drop_duplicates("club_id")
    aggregates = aggregates.merge(
        club_names.rename(columns={"name": "club_name"}),
        on="club_id",
        how="left",
        validate="many_to_one",
    )
    if aggregates.name.isna().any() or aggregates.club_name.isna().any():
        raise ValueError("Appearance records are missing a player or club reference")

    league_items = []
    for label, competition_id in COMPETITIONS.items():
        comp_membership = membership.loc[
            membership.competition_id.eq(competition_id)
        ]
        comp_appearances = aggregates.loc[
            aggregates.competition_id.eq(competition_id)
        ]
        season_items = []
        for season in sorted(SEASONS):
            season_members = comp_membership.loc[
                comp_membership.season.eq(season), "club_id"
            ].astype(int)
            season_rows = comp_appearances.loc[
                comp_appearances.season.eq(season)
            ]
            club_items = []
            for club_id in sorted(season_members):
                club_rows = season_rows.loc[season_rows.club_id.eq(club_id)]
                club_name = (
                    clubs.loc[clubs.club_id.eq(club_id), "name"].iloc[0]
                )
                club_items.append(
                    {
                        "club_id": int(club_id),
                        "name": str(club_name),
                        "player_count": int(club_rows.player_id.nunique()),
                        "players": records(
                            club_rows[
                                [
                                    "player_id",
                                    "name",
                                    "recorded_appearances",
                                    *stat_cols,
                                ]
                            ].sort_values(
                                ["recorded_appearances", "name"],
                                ascending=[False, True],
                            )
                        ),
                    }
                )
            season_items.append(
                {"season": int(season), "clubs": club_items}
            )
        league_items.append(
            {
                "id": label,
                "competition_id": competition_id,
                "label": "Premier League" if label == "premier-league" else "La Liga",
                "seasons": season_items,
            }
        )

    source = json.loads((ROOT / "reports/source_metadata.json").read_text())
    payload = {
        "meta": {
            "source": "Kaggle davidcariboo/player-scores, version 679 (Transfermarkt-sourced data)",
            "source_version": source["currentVersionNumber"],
            "source_updated": source["lastUpdated"][:10],
            "season_start_years": [2012, 2025],
            "scope_note": (
                "Players listed are those with at least one recorded appearance in a "
                "league match in the selected season. This source does not provide "
                "complete official registered-squad lists. Missing appearances are not proof of absence."
            ),
            "stat_note": "Recorded appearance rows and their source statistics; not full-season player quality measures.",
        },
        "leagues": league_items,
    }
    text = json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(text, encoding="utf-8")
    print(
        json.dumps(
            {
                "path": str(OUT.relative_to(ROOT)),
                "bytes": len(text.encode("utf-8")),
                "sha256": hashlib.sha256(text.encode("utf-8")).hexdigest(),
                "competitions": {
                    league["label"]: {
                        "seasons": len(league["seasons"]),
                        "club_seasons": sum(len(s["clubs"]) for s in league["seasons"]),
                        "distinct_clubs": len(
                            {
                                c["club_id"]
                                for season in league["seasons"]
                                for c in season["clubs"]
                            }
                        ),
                        "player_season_club_rows": sum(
                            len(c["players"])
                            for season in league["seasons"]
                            for c in season["clubs"]
                        ),
                        "distinct_players": len(
                            {
                                p["player_id"]
                                for season in league["seasons"]
                                for c in season["clubs"]
                                for p in c["players"]
                            }
                        ),
                    }
                    for league in league_items
                },
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
