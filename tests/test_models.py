import pytest

from football_transfer_audit.models import Transfer, ValidationError


def test_from_dict_valid(make_transfer_fixture):
    t = make_transfer_fixture()
    assert t.player_name == "Test Player"
    assert t.validate() == []


def test_from_dict_aliases():
    t = Transfer.from_dict(
        {
            "player": "Alias Player",
            "from": "X",
            "to": "Y",
            "fee": "10.5",
            "market_value": 12,
            "age": "24",
            "position": "st",
            "expiry": 2029,
            "date": "2025-01-15",
        }
    )
    assert t.fee_eur_m == 10.5
    assert t.position == "ST"
    assert t.transfer_type == "permanent"


def test_missing_player_name_raises():
    with pytest.raises(ValidationError, match="player_name"):
        Transfer.from_dict({"from_club": "A", "to_club": "B", "age": 25, "position": "CM",
                            "contract_expiry": 2028, "transfer_date": "2025-01-01"})


def test_same_clubs_rejected(make_transfer_fixture):
    with pytest.raises(ValidationError, match="must differ"):
        make_transfer_fixture(from_club="Same", to_club="same")


def test_invalid_position_rejected(make_transfer_fixture):
    with pytest.raises(ValidationError, match="position"):
        make_transfer_fixture(position="XX")


def test_negative_fee_rejected(make_transfer_fixture):
    with pytest.raises(ValidationError, match="fee_eur_m"):
        make_transfer_fixture(fee_eur_m=-5)


def test_age_out_of_range_rejected(make_transfer_fixture):
    with pytest.raises(ValidationError, match="age"):
        make_transfer_fixture(age=60)


def test_bad_date_rejected(make_transfer_fixture):
    with pytest.raises(ValidationError, match="transfer_date"):
        make_transfer_fixture(transfer_date="01/07/2025")


def test_validate_returns_errors_for_direct_construction():
    t = Transfer(
        player_name="",
        from_club="A",
        to_club="B",
        fee_eur_m=-1,
        market_value_eur_m=0,
        age=99,
        position="BAD",
        contract_expiry=1999,
        transfer_date=Transfer.from_dict(
            {"player_name": "X", "from_club": "A", "to_club": "B", "age": 25, "position": "CM",
             "contract_expiry": 2028, "transfer_date": "2025-01-01"}
        ).transfer_date,
    )
    errors = t.validate()
    assert len(errors) >= 4


def test_to_dict_round_trip(make_transfer_fixture):
    t = make_transfer_fixture()
    assert Transfer.from_dict(t.to_dict()) == t
