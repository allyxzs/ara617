.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara617 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara617 demo

grafico:
	./bin/ara617 grafico > assets/grafico.svg

serve:
	./bin/ara617 serve

assets:
	python3 tools/make_assets.py

check: test
	./bin/ara617 grafico > /tmp/ara617-grafico-check.svg
	diff assets/grafico.svg /tmp/ara617-grafico-check.svg
	./bin/ara617 demo > /dev/null

clean:
	rm -rf node_modules dist
