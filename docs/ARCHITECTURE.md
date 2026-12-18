# Architecture

## Layout

```
src/football_transfer_audit/
  __init__.py    public API (audit_transfers, Transfer, AuditConfig)
  __main__.py    python -m entrypoint
  models.py      Transfer dataclass + validation (no I/O)
  audit.py       rule engine + AuditReport (no I/O)
  loaders.py     CSV/JSON → list[Transfer] (I/O, precise errors)
  reporting.py   AuditReport → JSON/CSV/Markdown (I/O)
  config.py      JSON config file → AuditConfig
  cli.py         argparse CLI, exit codes
tests/           pytest suite (models, audit, loaders, reporting, cli)
examples/        sample CSV/JSON + config
```

## Design principles

1. **No silent failures.** Loaders raise `LoadError` with file + row numbers; models raise `ValidationError` with field context. The CLI maps these to exit code 2 (or 1 for `validate`).
2. **Pure core, thin edges.** `models` and `audit` do no I/O and are fully unit-testable. I/O lives in `loaders`/`reporting`/`cli`.
3. **Deterministic rules.** Findings are explainable: every finding has a `rule_id`, severity and message. No ML, no randomness.
4. **Zero runtime dependencies.** Stdlib only (`csv`, `json`, `argparse`, `dataclasses`). Dev tools (pytest/ruff/mypy) are optional extras.
5. **Money in EUR millions.** Keeps schemas comparable across leagues and avoids currency-conversion bugs. Convert at the edge if needed.

## Data flow

```
CSV/JSON ──loaders──▶ list[Transfer] ──audit──▶ AuditReport ──reporting──▶ JSON/CSV/MD
                              │                        │
                         ValidationError          summary() aggregates
```

## Risk scoring

Weighted sum capped at 100: critical 25, high 15, medium 8, low 3, info 1.
Used only for triage ordering (riskiest first), not as a pass/fail gate.

## Extending rules

Add a check in `audit.py::_audit_single`, give it a stable `rule_id`, pick a severity, and add a test in `tests/test_audit.py`. Keep rules independent so they can be enabled/disabled via `AuditConfig` thresholds.
