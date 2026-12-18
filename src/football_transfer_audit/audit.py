"""Audit engine: rule-based checks over a list of transfers.

Rules are intentionally transparent and deterministic so findings can be
explained to sporting/finance stakeholders. Every finding carries a
``rule_id`` and a human-readable message.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from typing import Any

from football_transfer_audit.models import Transfer

SEVERITY_WEIGHTS = {"critical": 25, "high": 15, "medium": 8, "low": 3, "info": 1}
SEVERITY_ORDER = {"critical": 0, "high": 1, "medium": 2, "low": 3, "info": 4}


@dataclass(frozen=True)
class AuditConfig:
    """Tunable thresholds for audit rules."""

    fee_deviation_threshold: float = 0.5
    """Flag when |fee - value| / value exceeds this ratio (0.5 = 50%)."""
    agent_fee_threshold: float = 0.10
    """Flag when agent_fee / fee exceeds this ratio (0.10 = 10%)."""
    expiring_contract_years: int = 1
    """Flag when contract expires within this many years of the transfer."""
    senior_age: int = 32
    young_age: int = 18
    mega_transfer_eur_m: float = 50.0
    high_value_free_eur_m: float = 10.0

    def validate(self) -> list[str]:
        errors: list[str] = []
        if not 0 < self.fee_deviation_threshold <= 5:
            errors.append("fee_deviation_threshold must be in (0, 5]")
        if not 0 <= self.agent_fee_threshold <= 1:
            errors.append("agent_fee_threshold must be in [0, 1]")
        if self.expiring_contract_years < 0:
            errors.append("expiring_contract_years must be >= 0")
        if not 15 <= self.senior_age <= 45:
            errors.append("senior_age must be between 15 and 45")
        if not 15 <= self.young_age <= 45:
            errors.append("young_age must be between 15 and 45")
        if self.mega_transfer_eur_m <= 0:
            errors.append("mega_transfer_eur_m must be > 0")
        if self.high_value_free_eur_m < 0:
            errors.append("high_value_free_eur_m must be >= 0")
        return errors


@dataclass(frozen=True)
class Finding:
    rule_id: str
    severity: str
    message: str
    player_name: str
    from_club: str
    to_club: str
    details: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True)
class TransferAudit:
    transfer: Transfer
    findings: list[Finding]
    risk_score: float

    @property
    def has_critical(self) -> bool:
        return any(f.severity == "critical" for f in self.findings)

    @property
    def max_severity(self) -> str:
        if not self.findings:
            return "none"
        return min(self.findings, key=lambda f: SEVERITY_ORDER[f.severity]).severity

    def to_dict(self) -> dict[str, Any]:
        return {
            "transfer": self.transfer.to_dict(),
            "risk_score": self.risk_score,
            "findings": [f.to_dict() for f in self.findings],
        }


@dataclass
class AuditReport:
    transfers: list[Transfer]
    audits: list[TransferAudit]
    config: AuditConfig
    generated_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))

    def summary(self) -> dict[str, Any]:
        total = len(self.transfers)
        with_findings = sum(1 for a in self.audits if a.findings)
        by_severity: dict[str, int] = {"critical": 0, "high": 0, "medium": 0, "low": 0, "info": 0}
        by_rule: dict[str, int] = {}
        for audit in self.audits:
            for finding in audit.findings:
                by_severity[finding.severity] += 1
                by_rule[finding.rule_id] = by_rule.get(finding.rule_id, 0) + 1
        total_fee = sum(t.fee_eur_m for t in self.transfers)
        total_value = sum(t.market_value_eur_m for t in self.transfers)
        total_agent = sum(t.agent_fee_eur_m for t in self.transfers)
        avg_risk = (sum(a.risk_score for a in self.audits) / total) if total else 0.0
        riskiest = sorted(self.audits, key=lambda a: a.risk_score, reverse=True)[:5]
        return {
            "total_transfers": total,
            "with_findings": with_findings,
            "clean": total - with_findings,
            "findings_by_severity": by_severity,
            "findings_by_rule": dict(sorted(by_rule.items(), key=lambda kv: -kv[1])),
            "total_fee_eur_m": round(total_fee, 2),
            "total_market_value_eur_m": round(total_value, 2),
            "total_agent_fee_eur_m": round(total_agent, 2),
            "average_risk_score": round(avg_risk, 2),
            "riskiest_transfers": [
                {
                    "player_name": a.transfer.player_name,
                    "from_club": a.transfer.from_club,
                    "to_club": a.transfer.to_club,
                    "risk_score": a.risk_score,
                    "findings": len(a.findings),
                }
                for a in riskiest
            ],
        }

    def to_dict(self) -> dict[str, Any]:
        return {
            "generated_at": self.generated_at.isoformat(),
            "config": asdict(self.config),
            "summary": self.summary(),
            "audits": [a.to_dict() for a in self.audits],
        }


def _risk_score(findings: list[Finding]) -> float:
    return float(min(100, sum(SEVERITY_WEIGHTS.get(f.severity, 0) for f in findings)))


def _audit_single(transfer: Transfer, config: AuditConfig, seen: set[tuple[str, str, str, str]]) -> TransferAudit:
    findings: list[Finding] = []

    def add(rule_id: str, severity: str, message: str, details: dict[str, Any] | None = None) -> None:
        findings.append(
            Finding(
                rule_id=rule_id,
                severity=severity,
                message=message,
                player_name=transfer.player_name,
                from_club=transfer.from_club,
                to_club=transfer.to_club,
                details=details or {},
            )
        )

    # --- Fee vs market value -------------------------------------------------
    fee = transfer.fee_eur_m
    value = transfer.market_value_eur_m
    if value > 0:
        deviation = abs(fee - value) / value
        if deviation > config.fee_deviation_threshold:
            severity = "high" if deviation > 1.0 else "medium"
            add(
                "FEE_VS_VALUE",
                severity,
                f"Fee EUR {fee:.1f}m deviates {deviation:.0%} from market value EUR {value:.1f}m",
                {"fee_eur_m": fee, "market_value_eur_m": value, "deviation": round(deviation, 4)},
            )
        if fee >= value * 3:
            add(
                "OVERPAY",
                "critical",
                f"Fee EUR {fee:.1f}m is >=300% of market value EUR {value:.1f}m — escalate for senior review",
                {"fee_eur_m": fee, "market_value_eur_m": value},
            )
        elif fee > value * 1.5:
            add(
                "OVERPAY",
                "high",
                f"Fee EUR {fee:.1f}m is >150% of market value EUR {value:.1f}m",
                {"fee_eur_m": fee, "market_value_eur_m": value},
            )
        elif fee < value * 0.5 and fee > 0:
            add(
                "UNDERVALUED",
                "medium",
                f"Fee EUR {fee:.1f}m is <50% of market value EUR {value:.1f}m — verify add-ons/loan terms",
                {"fee_eur_m": fee, "market_value_eur_m": value},
            )
    elif fee > 0 and value == 0:
        add(
            "MISSING_MARKET_VALUE",
            "low",
            "Market value is 0/missing — fee cannot be benchmarked",
            {"fee_eur_m": fee},
        )

    # --- Free / mega transfers ----------------------------------------------
    if fee == 0 and value >= config.high_value_free_eur_m:
        add(
            "FREE_TRANSFER_HIGH_VALUE",
            "medium",
            f"Free transfer of player valued at EUR {value:.1f}m — check wages, signing-on fee and sell-on clauses",
            {"market_value_eur_m": value},
        )
    if fee >= config.mega_transfer_eur_m:
        add(
            "MEGA_TRANSFER",
            "info",
            f"Mega transfer: fee EUR {fee:.1f}m exceeds EUR {config.mega_transfer_eur_m:.0f}m review threshold",
            {"fee_eur_m": fee},
        )

    # --- Agent fees ----------------------------------------------------------
    if fee > 0 and transfer.agent_fee_eur_m > 0:
        ratio = transfer.agent_fee_eur_m / fee
        if ratio > config.agent_fee_threshold:
            severity = "high" if ratio > 0.20 else "medium"
            add(
                "AGENT_FEE_HIGH",
                severity,
                f"Agent fee EUR {transfer.agent_fee_eur_m:.2f}m is {ratio:.0%} of transfer fee",
                {"agent_fee_eur_m": transfer.agent_fee_eur_m, "fee_eur_m": fee, "ratio": round(ratio, 4)},
            )

    # --- Contract & age ------------------------------------------------------
    years_left = transfer.contract_expiry - transfer.transfer_date.year
    if years_left <= config.expiring_contract_years:
        add(
            "EXPIRING_CONTRACT",
            "medium",
            f"Contract expires {transfer.contract_expiry} ({years_left} year(s) after transfer) — renewal risk",
            {"contract_expiry": transfer.contract_expiry, "years_left": years_left},
        )
    if transfer.age >= config.senior_age:
        add(
            "SENIOR_PLAYER",
            "low",
            f"Player is {transfer.age} — resale value and wage risk; check contract length",
            {"age": transfer.age},
        )
    if transfer.age <= config.young_age:
        add(
            "YOUNG_PROSPECT",
            "info",
            f"Player is {transfer.age} — development risk; verify loan-back / sell-on terms",
            {"age": transfer.age},
        )

    # --- Duplicates ----------------------------------------------------------
    key = (
        transfer.player_name.strip().lower(),
        transfer.from_club.strip().lower(),
        transfer.to_club.strip().lower(),
        transfer.transfer_date.isoformat(),
    )
    if key in seen:
        add(
            "DUPLICATE_TRANSFER",
            "high",
            "Duplicate transfer record (same player, clubs and date)",
            {"transfer_date": transfer.transfer_date.isoformat()},
        )
    else:
        seen.add(key)

    findings.sort(key=lambda f: SEVERITY_ORDER[f.severity])
    return TransferAudit(transfer=transfer, findings=findings, risk_score=_risk_score(findings))


def audit_transfers(transfers: list[Transfer], config: AuditConfig | None = None) -> AuditReport:
    """Audit a list of transfers. Returns a report; never mutates inputs."""
    cfg = config or AuditConfig()
    problems = cfg.validate()
    if problems:
        raise ValueError("Invalid AuditConfig: " + "; ".join(problems))
    seen: set[tuple[str, str, str, str]] = set()
    audits = [_audit_single(t, cfg, seen) for t in transfers]
    return AuditReport(transfers=list(transfers), audits=audits, config=cfg)
