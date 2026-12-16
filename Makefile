.PHONY: check verify
BREAKFIX_TEST_PORT ?= 0
check:
	python3 -B -m unittest discover -s tests -v
	./breakfix list >/dev/null
verify: check
	python3 -B tests/verify.py
	python3 -B tests/regressions.py
	python3 -B tests/terminal.py
	python3 -B tests/attached.py --port "$(BREAKFIX_TEST_PORT)"
	python3 -B tests/desk.py --port "$(BREAKFIX_TEST_PORT)"
	python3 -B tests/catalogue.py --port "$(BREAKFIX_TEST_PORT)"
