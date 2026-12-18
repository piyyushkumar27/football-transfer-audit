from football_transfer_audit.audit import AuditConfig, audit_transfers


def _rules(report):
    return {f.rule_id for a in report.audits for f in a.findings}


def test_clean_transfer_has_no_findings(make_transfer_fixture):
    report = audit_transfers([make_transfer_fixture()])
    assert report.audits[0].findings == []
    assert report.audits[0].risk_score == 0
    assert report.summary()["clean"] == 1


def test_overpay_flagged(make_transfer_fixture):
    report = audit_transfers([make_transfer_fixture(fee_eur_m=60, market_value_eur_m=20)])
    assert "OVERPAY" in _rules(report)
    assert "FEE_VS_VALUE" in _rules(report)
    assert report.audits[0].risk_score > 0


def test_undervalued_flagged(make_transfer_fixture):
    report = audit_transfers([make_transfer_fixture(fee_eur_m=5, market_value_eur_m=20)])
    assert "UNDERVALUED" in _rules(report)


def test_free_transfer_high_value(make_transfer_fixture):
    report = audit_transfers([make_transfer_fixture(fee_eur_m=0, market_value_eur_m=25)])
    assert "FREE_TRANSFER_HIGH_VALUE" in _rules(report)


def test_agent_fee_high(make_transfer_fixture):
    report = audit_transfers([make_transfer_fixture(fee_eur_m=20, agent_fee_eur_m=6)])
    assert "AGENT_FEE_HIGH" in _rules(report)


def test_expiring_contract(make_transfer_fixture):
    report = audit_transfers([make_transfer_fixture(contract_expiry=2025)])
    assert "EXPIRING_CONTRACT" in _rules(report)


def test_senior_and_young(make_transfer_fixture):
    senior = audit_transfers([make_transfer_fixture(age=34)])
    young = audit_transfers([make_transfer_fixture(age=17)])
    assert "SENIOR_PLAYER" in _rules(senior)
    assert "YOUNG_PROSPECT" in _rules(young)


def test_mega_transfer(make_transfer_fixture):
    report = audit_transfers([make_transfer_fixture(fee_eur_m=80, market_value_eur_m=80)])
    assert "MEGA_TRANSFER" in _rules(report)


def test_duplicate_detection(make_transfer_fixture):
    t = make_transfer_fixture()
    report = audit_transfers([t, t])
    assert "DUPLICATE_TRANSFER" in _rules(report)
    assert report.audits[1].findings  # second copy flagged, first is not


def test_missing_market_value(make_transfer_fixture):
    report = audit_transfers([make_transfer_fixture(market_value_eur_m=0)])
    assert "MISSING_MARKET_VALUE" in _rules(report)


def test_custom_thresholds(make_transfer_fixture):
    # 20% deviation is fine at default 50%, flagged at 10%.
    t = make_transfer_fixture(fee_eur_m=24, market_value_eur_m=20)
    assert "FEE_VS_VALUE" not in _rules(audit_transfers([t]))
    strict = audit_transfers([t], AuditConfig(fee_deviation_threshold=0.10))
    assert "FEE_VS_VALUE" in _rules(strict)


def test_invalid_config_raises():
    import pytest

    with pytest.raises(ValueError, match="Invalid AuditConfig"):
        audit_transfers([], AuditConfig(fee_deviation_threshold=99))


def test_summary_counts(make_transfer_fixture):
    report = audit_transfers(
        [make_transfer_fixture(), make_transfer_fixture(player_name="P2", fee_eur_m=60, market_value_eur_m=20)]
    )
    s = report.summary()
    assert s["total_transfers"] == 2
    assert s["total_fee_eur_m"] == 80.0
    assert s["findings_by_severity"]["high"] >= 1
    assert s["riskiest_transfers"][0]["player_name"] == "P2"
