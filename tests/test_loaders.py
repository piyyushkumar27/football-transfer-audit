import json

import pytest

from football_transfer_audit.loaders import LoadError, load_csv, load_json, load_transfers

CSV = """player_name,from_club,to_club,fee_eur_m,market_value_eur_m,age,position,contract_expiry,transfer_date,agent_fee_eur_m
Alice,Club A,Club B,20,20,25,CM,2028,2025-07-01,1.0
Bob,Club C,Club D,0,15,22,ST,2027,2025-07-02,0
"""

RECORD = {
    "player_name": "Alice",
    "from_club": "Club A",
    "to_club": "Club B",
    "fee_eur_m": 20,
    "market_value_eur_m": 20,
    "age": 25,
    "position": "CM",
    "contract_expiry": 2028,
    "transfer_date": "2025-07-01",
}


def test_load_csv(tmp_path):
    p = tmp_path / "t.csv"
    p.write_text(CSV)
    transfers = load_csv(p)
    assert len(transfers) == 2
    assert transfers[0].player_name == "Alice"


def test_load_csv_invalid_row_reports_line(tmp_path):
    p = tmp_path / "bad.csv"
    p.write_text(CSV.replace("20,20,25", "20,20,99"))
    with pytest.raises(LoadError, match=":2:"):
        load_csv(p)


def test_load_csv_empty_rows_skipped(tmp_path):
    p = tmp_path / "t.csv"
    p.write_text(CSV + "\n\n")
    assert len(load_csv(p)) == 2


def test_load_json_list(tmp_path):
    p = tmp_path / "t.json"
    p.write_text(json.dumps([RECORD]))
    assert load_json(p)[0].player_name == "Alice"


def test_load_json_wrapped(tmp_path):
    p = tmp_path / "t.json"
    p.write_text(json.dumps({"transfers": [RECORD]}))
    assert len(load_json(p)) == 1


def test_load_json_malformed(tmp_path):
    p = tmp_path / "t.json"
    p.write_text("{not json")
    with pytest.raises(LoadError, match="invalid JSON"):
        load_json(p)


def test_load_missing_file(tmp_path):
    with pytest.raises(LoadError, match="not found"):
        load_transfers(tmp_path / "nope.csv")


def test_load_unsupported_extension(tmp_path):
    p = tmp_path / "t.txt"
    p.write_text("hello")
    with pytest.raises(LoadError, match="unsupported format"):
        load_transfers(p)


def test_load_empty_file(tmp_path):
    p = tmp_path / "t.csv"
    p.write_text("player_name,from_club\n")
    with pytest.raises(LoadError, match="no transfer records"):
        load_csv(p)
