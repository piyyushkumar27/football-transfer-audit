from football_transfer_audit.audit import audit_transfers
from football_transfer_audit.reporting import (
    format_markdown,
    format_summary,
    write_csv,
    write_json,
    write_markdown,
)


def test_write_json_round_trip(tmp_path, make_transfer_fixture):
    report = audit_transfers([make_transfer_fixture(fee_eur_m=60, market_value_eur_m=20)])
    out = write_json(report, tmp_path / "r.json")
    import json

    payload = json.loads(out.read_text())
    assert payload["audits"][0]["findings"][0]["rule_id"] in {"OVERPAY", "FEE_VS_VALUE"}


def test_write_csv_includes_clean_and_flagged(tmp_path, make_transfer_fixture):
    report = audit_transfers(
        [make_transfer_fixture(), make_transfer_fixture(player_name="P2", fee_eur_m=60, market_value_eur_m=20)]
    )
    out = write_csv(report, tmp_path / "r.csv")
    text = out.read_text()
    assert "player_name" in text
    assert "OVERPAY" in text


def test_markdown_and_summary(make_transfer_fixture):
    report = audit_transfers([make_transfer_fixture()])
    assert "# Football Transfer Audit Report" in format_markdown(report)
    assert "Transfers audited: 1" in format_summary(report)


def test_write_markdown_creates_parents(tmp_path, make_transfer_fixture):
    report = audit_transfers([make_transfer_fixture()])
    out = write_markdown(report, tmp_path / "nested" / "r.md")
    assert out.exists()
