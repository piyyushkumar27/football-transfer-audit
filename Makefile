.PHONY: install test lint typecheck demo clean

install:
	pip install -e ".[dev]"

test:
	pytest -q

lint:
	ruff check src tests

typecheck:
	mypy src

demo:
	@python -m football_transfer_audit audit examples/sample_transfers.csv --output report.json --format json; code=$$?; test $$code -eq 0 -o $$code -eq 1

clean:
	rm -rf __pycache__ .pytest_cache .mypy_cache .ruff_cache htmlcov .coverage
