"""Data models and validation for football transfers.

All monetary values are in millions of euros (EUR m) to keep the
schema simple and comparable across leagues. Dates are ISO-8601.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date

VALID_POSITIONS = frozenset(
    {
        "GK",
        "RB",
        "CB",
        "LB",
        "RWB",
        "LWB",
        "CDM",
        "CM",
        "CAM",
        "RM",
        "LM",
        "RW",
        "LW",
        "ST",
        "CF",
    }
)

VALID_TRANSFER_TYPES = frozenset({"permanent", "loan", "free"})


class ValidationError(ValueError):
    """Raised when a transfer record fails validation."""

    def __init__(self, message: str, *, source: str = "") -> None:
        self.source = source
        super().__init__(f"{source}: {message}" if source else message)


def _parse_date(raw: object, *, source: str) -> date:
    if isinstance(raw, date):
        return raw
    if not isinstance(raw, str) or not raw.strip():
        raise ValidationError(f"transfer_date must be an ISO date string, got {raw!r}", source=source)
    try:
        return date.fromisoformat(raw.strip())
    except ValueError as exc:
        raise ValidationError(f"invalid transfer_date {raw!r} (expected YYYY-MM-DD)", source=source) from exc


def _parse_float(raw: object, name: str, *, source: str) -> float:
    if isinstance(raw, bool):
        raise ValidationError(f"{name} must be a number, got {raw!r}", source=source)
    if isinstance(raw, (int, float)):
        return float(raw)
    if isinstance(raw, str):
        text = raw.strip().replace(",", "")
        if text in ("", "-", "N/A", "n/a", "null"):
            raise ValidationError(f"{name} is missing", source=source)
        try:
            return float(text)
        except ValueError as exc:
            raise ValidationError(f"{name} must be a number, got {raw!r}", source=source) from exc
    raise ValidationError(f"{name} must be a number, got {raw!r}", source=source)


def _parse_int(raw: object, name: str, *, source: str) -> int:
    if isinstance(raw, bool):
        raise ValidationError(f"{name} must be an integer, got {raw!r}", source=source)
    if isinstance(raw, int):
        return raw
    if isinstance(raw, float) and raw.is_integer():
        return int(raw)
    if isinstance(raw, str):
        text = raw.strip()
        if not text:
            raise ValidationError(f"{name} is missing", source=source)
        try:
            return int(float(text))
        except ValueError as exc:
            raise ValidationError(f"{name} must be an integer, got {raw!r}", source=source) from exc
    raise ValidationError(f"{name} must be an integer, got {raw!r}", source=source)


def _require_str(raw: object, name: str, *, source: str) -> str:
    if not isinstance(raw, str) or not raw.strip():
        raise ValidationError(f"{name} is required and must be a non-empty string", source=source)
    return raw.strip()


def _optional_str(raw: object) -> str:
    if raw is None:
        return ""
    return str(raw).strip()


@dataclass(frozen=True)
class Transfer:
    """A single player transfer record."""

    player_name: str
    from_club: str
    to_club: str
    fee_eur_m: float
    market_value_eur_m: float
    age: int
    position: str
    contract_expiry: int
    transfer_date: date
    agent_fee_eur_m: float = 0.0
    league_from: str = ""
    league_to: str = ""
    transfer_type: str = "permanent"

    def validate(self) -> list[str]:
        """Return a list of validation problems (empty when valid)."""
        errors: list[str] = []
        if not self.player_name.strip():
            errors.append("player_name is required")
        if not self.from_club.strip():
            errors.append("from_club is required")
        if not self.to_club.strip():
            errors.append("to_club is required")
        if self.from_club.strip().lower() == self.to_club.strip().lower():
            errors.append("from_club and to_club must differ")
        if self.fee_eur_m < 0:
            errors.append("fee_eur_m must be >= 0")
        if self.market_value_eur_m < 0:
            errors.append("market_value_eur_m must be >= 0")
        if self.agent_fee_eur_m < 0:
            errors.append("agent_fee_eur_m must be >= 0")
        if not 15 <= self.age <= 45:
            errors.append("age must be between 15 and 45")
        if self.position not in VALID_POSITIONS:
            errors.append(f"position must be one of {sorted(VALID_POSITIONS)}, got {self.position!r}")
        if not 2020 <= self.contract_expiry <= 2040:
            errors.append("contract_expiry must be a year between 2020 and 2040")
        if self.transfer_type not in VALID_TRANSFER_TYPES:
            errors.append(f"transfer_type must be one of {sorted(VALID_TRANSFER_TYPES)}")
        if self.transfer_date.year < 2000 or self.transfer_date.year > 2100:
            errors.append("transfer_date year out of plausible range")
        return errors

    @classmethod
    def from_dict(cls, data: dict[str, object], *, source: str = "") -> Transfer:
        """Build a Transfer from a raw mapping, raising ValidationError on bad input.

        Accepts both canonical field names (``fee_eur_m``) and common
        aliases (``fee``, ``market_value``, ``transfer_fee``) so CSV/JSON
        exports from different sources can be ingested without renaming.
        """
        if not isinstance(data, dict):
            raise ValidationError(f"record must be an object, got {type(data).__name__}", source=source)

        def pick(*names: str, default: object = None) -> object:
            for name in names:
                if name in data and data[name] is not None and data[name] != "":
                    return data[name]
            return default

        transfer = cls(
            player_name=_require_str(pick("player_name", "player", "name"), "player_name", source=source),
            from_club=_require_str(pick("from_club", "from", "selling_club"), "from_club", source=source),
            to_club=_require_str(pick("to_club", "to", "buying_club"), "to_club", source=source),
            fee_eur_m=_parse_float(pick("fee_eur_m", "fee", "transfer_fee", default=0), "fee_eur_m", source=source),
            market_value_eur_m=_parse_float(
                pick("market_value_eur_m", "market_value", "value", default=0),
                "market_value_eur_m",
                source=source,
            ),
            age=_parse_int(pick("age"), "age", source=source),
            position=str(pick("position", default="")).strip().upper(),
            contract_expiry=_parse_int(pick("contract_expiry", "expiry"), "contract_expiry", source=source),
            transfer_date=_parse_date(pick("transfer_date", "date"), source=source),
            agent_fee_eur_m=_parse_float(pick("agent_fee_eur_m", "agent_fee", default=0), "agent_fee_eur_m", source=source),
            league_from=_optional_str(pick("league_from", "from_league", default="")),
            league_to=_optional_str(pick("league_to", "to_league", default="")),
            transfer_type=str(pick("transfer_type", "type", default="permanent")).strip().lower(),
        )
        problems = transfer.validate()
        if problems:
            raise ValidationError("; ".join(problems), source=source)
        return transfer

    def to_dict(self) -> dict[str, object]:
        """Serialise to a plain dict (JSON-friendly)."""
        return {
            "player_name": self.player_name,
            "from_club": self.from_club,
            "to_club": self.to_club,
            "fee_eur_m": self.fee_eur_m,
            "market_value_eur_m": self.market_value_eur_m,
            "age": self.age,
            "position": self.position,
            "contract_expiry": self.contract_expiry,
            "transfer_date": self.transfer_date.isoformat(),
            "agent_fee_eur_m": self.agent_fee_eur_m,
            "league_from": self.league_from,
            "league_to": self.league_to,
            "transfer_type": self.transfer_type,
        }


@dataclass
class TransferRecord:
    """A transfer plus its origin for error reporting."""

    transfer: Transfer
    source: str = field(default="")
