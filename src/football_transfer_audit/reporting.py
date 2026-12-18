"""Report writers: JSON, CSV and Markdown outputs."""

from __future__ import annotations

import csv
import json
from pathlib import Path

from football_transfer_audit.audit import AuditReport


def write_json(report: AuditReport, path: str | Path) -> Path:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(report.to_dict(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return p


def write_csv(report: AuditReport, path: str | Path) -> Path:
    """One row per finding (clean transfers get a single 'no findings' row)."""
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    with p.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow(
            [
                "player_name",
                "from_club",
                "to_club",
                "fee_eur_m",
                "market_value_eur_m",
                "risk_score",
                "rule_id",
                "severity",
                "message",
            ]
        )
        for audit in report.audits:
            t = audit.transfer
            if not audit.findings:
                writer.writerow(
                    [t.player_name, t.from_club, t.to_club, t.fee_eur_m, t.market_value_eur_m, audit.risk_score, "", "", ""]
                )
            else:
                for f in audit.findings:
                    writer.writerow(
                        [
                            t.player_name,
                            t.from_club,
                            t.to_club,
                            t.fee_eur_m,
                            t.market_value_eur_m,
                            audit.risk_score,
                            f.rule_id,
                            f.severity,
                            f.message,
                        ]
                    )
    return p


def write_markdown(report: AuditReport, path: str | Path) -> Path:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(format_markdown(report), encoding="utf-8")
    return p


def format_markdown(report: AuditReport) -> str:
    s = report.summary()
    lines = [
        "# Football Transfer Audit Report",
        "",
        f"Generated: {report.generated_at.isoformat()}",
        "",
        "## Summary",
        "",
        f"- Total transfers: **{s['total_transfers']}**",
        f"- Clean (no findings): **{s['clean']}**",
        f"- With findings: **{s['with_findings']}**",
        f"- Total fees: **EUR {s['total_fee_eur_m']}m** (market value EUR {s['total_market_value_eur_m']}m)",
        f"- Total agent fees: **EUR {s['total_agent_fee_eur_m']}m**",
        f"- Average risk score: **{s['average_risk_score']}** / 100",
        "",
        "### Findings by severity",
        "",
        "| Severity | Count |",
        "|---|---|",
    ]
    for sev, count in s["findings_by_severity"].items():
        lines.append(f"| {sev} | {count} |")
    lines += ["", "### Findings by rule", "", "| Rule | Count |", "|---|---|"]
    for rule, count in s["findings_by_rule"].items():
        lines.append(f"| {rule} | {count} |")
    lines += ["", "## Riskiest transfers", ""]
    if s["riskiest_transfers"]:
        lines += ["| Player | From → To | Risk | Findings |", "|---|---|---|---|"]
        for r in s["riskiest_transfers"]:
            lines.append(f"| {r['player_name']} | {r['from_club']} → {r['to_club']} | {r['risk_score']:.0f} | {r['findings']} |")
    else:
        lines.append("_No transfers audited._")
    lines += ["", "## Details", ""]
    for audit in report.audits:
        t = audit.transfer
        lines.append(f"### {t.player_name} ({t.from_club} → {t.to_club}) — risk {audit.risk_score:.0f}/100")
        lines.append("")
        if not audit.findings:
            lines.append("No findings.")
        else:
            for f in audit.findings:
                lines.append(f"- **[{f.severity}] {f.rule_id}**: {f.message}")
        lines.append("")
    return "\n".join(lines)


def format_summary(report: AuditReport) -> str:
    """One-screen stdout summary for the CLI."""
    s = report.summary()
    lines = [
        f"Transfers audited: {s['total_transfers']}  (clean: {s['clean']}, with findings: {s['with_findings']})",
        f"Total fees: EUR {s['total_fee_eur_m']}m  |  Agent fees: EUR {s['total_agent_fee_eur_m']}m",
        f"Average risk: {s['average_risk_score']}/100",
        "Findings by severity: " + ", ".join(f"{k}={v}" for k, v in s["findings_by_severity"].items()),
    ]
    if s["riskiest_transfers"]:
        lines.append("Riskiest:")
        for r in s["riskiest_transfers"][:3]:
            lines.append(f"  - {r['player_name']} ({r['from_club']} → {r['to_club']}): {r['risk_score']:.0f}/100")
    return "\n".join(lines)
