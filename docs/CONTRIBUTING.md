# Contributing

## Setup

```bash
pip install -e ".[dev]"
```

## Workflow

1. Branch from `main`, keep changes focused.
2. Add/extend tests for every behaviour change (`tests/`).
3. Run the full check suite before pushing:

```bash
make lint       # ruff check src tests
make typecheck  # mypy src (strict)
make test       # pytest
```

4. Update `README.md` (rules/config) and `CHANGELOG.md` when behaviour changes.

## Conventions

- Python ≥ 3.10, type hints everywhere, `from __future__ import annotations`.
- Line length 100 (ruff). No new runtime dependencies without discussion.
- Error messages must include file/row context for loaders.
- New audit rules need a stable `rule_id`, severity, message and a test.

## Reporting bugs

Include: input file (redacted), command, expected vs actual output, and exit code.
