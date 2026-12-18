import json

from football_transfer_audit.cli import main

CSV = """player_name,from_club,to_club,fee_eur_m,market_value_eur_m,age,position,contract_expiry,transfer_date,agent_fee_eur_m
Alice,Club A,Club B,20,20,25,CM,2028,2025-07-01,1.0
"""


def _write(tmp_path, name="t.csv", content=CSV):
    p = tmp_path / name
    p.write_text(content)
    return p


def test_validate_ok(tmp_path, capsys):
    assert main(["validate", str(_write(tmp_path))]) == 0
    assert "OK" in capsys.readouterr().out


def test_validate_bad_returns_1(tmp_path):
    bad = CSV.replace("20,20,25", "20,20,99")
    assert main(["validate", str(_write(tmp_path, content=bad))]) == 1


def test_audit_writes_json(tmp_path, capsys):
    out = tmp_path / "report.json"
    code = main(["audit", str(_write(tmp_path)), "--output", str(out), "--format", "json"])
    assert code == 0
    payload = json.loads(out.read_text())
    assert payload["summary"]["total_transfers"] == 1
    assert "Report written" in capsys.readouterr().out


def test_audit_critical_returns_1(tmp_path):
    risky = CSV.replace("Alice,Club A,Club B,20,20", "Alice,Club A,Club B,60,20")
    out = tmp_path / "r.json"
    assert main(["audit", str(_write(tmp_path, content=risky)), "--output", str(out)]) == 1


def test_audit_missing_file_returns_2(tmp_path):
    assert main(["audit", str(tmp_path / "nope.csv")]) == 2


def test_audit_csv_and_md_formats(tmp_path):
    for fmt, suffix in [("csv", "r.csv"), ("md", "r.md")]:
        out = tmp_path / suffix
        assert main(["audit", str(_write(tmp_path)), "--output", str(out), "--format", fmt]) == 0
        assert out.exists() and out.stat().st_size > 0


def test_summarize(tmp_path, capsys):
    assert main(["summarize", str(_write(tmp_path))]) == 0
    assert "Transfers audited" in capsys.readouterr().out


def test_audit_with_config_file(tmp_path):
    cfg = tmp_path / "cfg.json"
    cfg.write_text(json.dumps({"fee_deviation_threshold": 0.1}))
    out = tmp_path / "r.json"
    assert main(["audit", str(_write(tmp_path)), "--config", str(cfg), "--output", str(out)]) == 0


def test_audit_bad_config_returns_2(tmp_path):
    cfg = tmp_path / "cfg.json"
    cfg.write_text(json.dumps({"unknown_key": 1}))
    assert main(["audit", str(_write(tmp_path)), "--config", str(cfg)]) == 2
