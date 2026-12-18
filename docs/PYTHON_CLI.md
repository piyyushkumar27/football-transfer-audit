# football-transfer-audit

Audit football transfers for **fee anomalies, contract risks and financial compliance** — a small, dependency-free Python CLI that ingests CSV/JSON transfer lists and produces explainable findings with risk scores.

> Status: Alpha (v0.1.0). Rules are transparent and deterministic; thresholds are configurable.

## Quick start

```bash
pip install -e .
# or: pip install -e ".[dev]"  (adds pytest/ruff/mypy)

football-transfer-audit audit examples/sample_transfers.csv --output report.json --format json
football-transfer-audit validate examples/sample_transfers.csv
football-transfer-audit summarize examples/sample_transfers.json
```

Also runnable as a module: `python -m football_transfer_audit audit ...`

## Input format

CSV (header row) or JSON (list, or `{"transfers": [...]}`).

| Field | Type | Required | Notes |
|---|---|---|---|
| `player_name` | string | yes | Aliases: `player`, `name` |
| `from_club` / `to_club` | string | yes | Must differ. Aliases: `from`/`to`, `selling_club`/`buying_club` |
| `fee_eur_m` | number | yes (default 0) | EUR millions. Aliases: `fee`, `transfer_fee` |
| `market_value_eur_m` | number | yes (default 0) | EUR millions. Aliases: `market_value`, `value` |
| `age` | int | yes | 15–45 |
| `position` | string | yes | `GK RB CB LB RWB LWB CDM CM CAM RM LM RW LW ST CF` |
| `contract_expiry` | year | yes | 2020–2040. Alias: `expiry` |
| `transfer_date` | `YYYY-MM-DD` | yes | Alias: `date` |
| `agent_fee_eur_m` | number | no (default 0) | Alias: `agent_fee` |
| `league_from` / `league_to` | string | no | |
| `transfer_type` | string | no (default `permanent`) | `permanent` / `loan` / `free` |

See [`examples/sample_transfers.csv`](examples/sample_transfers.csv) and [`examples/sample_transfers.json`](examples/sample_transfers.json).

## Audit rules

| Rule | Severity | Meaning |
|---|---|---|
| `FEE_VS_VALUE` | medium/high | Fee deviates from market value beyond threshold |
| `OVERPAY` | high | Fee > 150% of market value |
| `UNDERVALUED` | medium | Fee < 50% of market value (check add-ons/loan terms) |
| `MISSING_MARKET_VALUE` | low | Market value 0 — fee cannot be benchmarked |
| `FREE_TRANSFER_HIGH_VALUE` | medium | Free transfer of a high-value player |
| `AGENT_FEE_HIGH` | medium/high | Agent fee > 10% (high if > 20%) of fee |
| `EXPIRING_CONTRACT` | medium | Contract expires within 1 year of transfer |
| `SENIOR_PLAYER` | low | Age ≥ 32 — resale/wage risk |
| `YOUNG_PROSPECT` | info | Age ≤ 18 — development risk |
| `MEGA_TRANSFER` | info | Fee ≥ EUR 50m — needs senior review |
| `DUPLICATE_TRANSFER` | high | Same player + clubs + date seen twice |

Risk score (0–100) is a weighted sum of findings (critical 25, high 15, medium 8, low 3, info 1).

## Configuration

Thresholds via CLI flags or a JSON config file (see [`examples/config.json`](examples/config.json)):

```bash
football-transfer-audit audit input.csv --config examples/config.json --output report.md --format md
football-transfer-audit audit input.csv --fee-threshold 0.3 --agent-threshold 0.08
```

| Key | Default |
|---|---|
| `fee_deviation_threshold` | 0.5 |
| `agent_fee_threshold` | 0.10 |
| `expiring_contract_years` | 1 |
| `senior_age` / `young_age` | 32 / 18 |
| `mega_transfer_eur_m` | 50.0 |
| `high_value_free_eur_m` | 10.0 |

## Output formats

- `json` — full report with summary + per-transfer findings (default)
- `csv` — one row per finding
- `md` — human-readable Markdown report

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Success (no critical findings for `audit`) |
| 1 | `audit` found critical findings, or `validate` found invalid rows |
| 2 | Usage / file / config error |

## Development

```bash
make install   # pip install -e ".[dev]"
make test      # pytest
make lint      # ruff check src tests
make typecheck # mypy src
make demo      # audit the sample CSV
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for design notes and [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) for workflow.

## License

MIT — see [`LICENSE`](LICENSE).
