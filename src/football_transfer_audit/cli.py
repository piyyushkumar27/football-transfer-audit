"""Command-line interface.

Exit codes:
    0 — success (no critical findings for ``audit``)
    1 — ``audit`` found critical findings, or ``validate`` found invalid rows
    2 — usage / file / config error
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from football_transfer_audit.audit import AuditConfig, audit_transfers
from football_transfer_audit.config import ConfigError, load_config
from football_transfer_audit.loaders import LoadError, load_transfers
from football_transfer_audit.reporting import format_summary, write_csv, write_json, write_markdown


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="football-transfer-audit",
        description="Audit football transfers for fee anomalies, contract risks and compliance issues.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_audit = sub.add_parser("audit", help="Audit a CSV/JSON file of transfers and write a report.")
    p_audit.add_argument("input", help="Input CSV or JSON file")
    p_audit.add_argument("--output", "-o", default=None, help="Report path (default: stdout summary only)")
    p_audit.add_argument("--format", choices=["json", "csv", "md"], default="json", help="Report format")
    p_audit.add_argument("--config", default=None, help="JSON config file with thresholds")
    p_audit.add_argument("--fee-threshold", type=float, default=None, help="Fee-vs-value deviation threshold (0-5)")
    p_audit.add_argument("--agent-threshold", type=float, default=None, help="Agent-fee ratio threshold (0-1)")

    p_validate = sub.add_parser("validate", help="Validate a CSV/JSON file without auditing.")
    p_validate.add_argument("input", help="Input CSV or JSON file")

    p_sum = sub.add_parser("summarize", help="Print quick statistics for a CSV/JSON file.")
    p_sum.add_argument("input", help="Input CSV or JSON file")

    return parser


def _cmd_audit(args: argparse.Namespace) -> int:
    try:
        cfg = load_config(args.config)
        if args.fee_threshold is not None or args.agent_threshold is not None:
            cfg = AuditConfig(
                fee_deviation_threshold=args.fee_threshold if args.fee_threshold is not None else cfg.fee_deviation_threshold,
                agent_fee_threshold=args.agent_threshold if args.agent_threshold is not None else cfg.agent_fee_threshold,
                expiring_contract_years=cfg.expiring_contract_years,
                senior_age=cfg.senior_age,
                young_age=cfg.young_age,
                mega_transfer_eur_m=cfg.mega_transfer_eur_m,
                high_value_free_eur_m=cfg.high_value_free_eur_m,
            )
            problems = cfg.validate()
            if problems:
                print("error: " + "; ".join(problems), file=sys.stderr)
                return 2
        transfers = load_transfers(args.input)
    except (LoadError, ConfigError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    report = audit_transfers(transfers, cfg)
    print(format_summary(report))
    if args.output:
        out = Path(args.output)
        if args.format == "json":
            write_json(report, out)
        elif args.format == "csv":
            write_csv(report, out)
        else:
            write_markdown(report, out)
        print(f"Report written to {out}")
    has_critical = any(a.has_critical for a in report.audits)
    return 1 if has_critical else 0


def _cmd_validate(args: argparse.Namespace) -> int:
    try:
        transfers = load_transfers(args.input)
    except LoadError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    print(f"OK: {len(transfers)} transfer(s) valid in {args.input}")
    return 0


def _cmd_summarize(args: argparse.Namespace) -> int:
    try:
        transfers = load_transfers(args.input)
    except LoadError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    report = audit_transfers(transfers)
    print(format_summary(report))
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)
    if args.command == "audit":
        return _cmd_audit(args)
    if args.command == "validate":
        return _cmd_validate(args)
    if args.command == "summarize":
        return _cmd_summarize(args)
    parser.print_help()
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
