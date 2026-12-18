import pytest

from football_transfer_audit.models import Transfer


def make_transfer(**overrides) -> Transfer:
    base = {
        "player_name": "Test Player",
        "from_club": "Club A",
        "to_club": "Club B",
        "fee_eur_m": 20.0,
        "market_value_eur_m": 20.0,
        "age": 25,
        "position": "CM",
        "contract_expiry": 2028,
        "transfer_date": "2025-07-01",
        "agent_fee_eur_m": 1.0,
    }
    base.update(overrides)
    return Transfer.from_dict(base)


@pytest.fixture
def make_transfer_fixture():
    return make_transfer
