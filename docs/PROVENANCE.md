# Source and distribution

The original Bad Gateway Club code, incident tickets, lessons, documentation and SVG artwork are available under the [MIT License](../LICENSE). Copyright © 2026 sudokuprod.

## Training material

The screenshots show practice sessions with synthetic data. The terminal illustrations reproduce output recorded by `tests/terminal.py`. The offline demo in `web/data.js` uses probes and check results from synthetic test runs. The [sample generator](../tests/samples.py) excludes learner notes and personal reports.

The portable reader combines the same synthetic matrix with four fixed diagnostic commands per draw. The commands come from the bilingual lessons. Their captured output in `web/recordings.json` comes from `tests/lessons.py`. Both proposed repairs use recorded check results. The release search infers the series between the known endpoints from the measured transition. See the [verification guide](VERIFY.md) to regenerate the collection.

The two animated README walkthroughs are edited recordings of synthetic Checkout sessions in English and Russian. They use the actual catalogue, terminal, timeline and recovery result. The cursor and closing graphic are overlays. The repair itself is omitted. The cover uses original SVG lettering and artwork. The commands and HTTP statuses come from the same lab.

## Browser dependencies

The live terminal loads two MIT-licensed packages from `web/vendor`. The files were copied unchanged from the npm archives below after verifying their SHA-512 digests. The [reader tests](../tests/test_reader.py) check each bundled file against its SHA-256 digest.

- [@xterm/xterm 6.0.0](https://registry.npmjs.org/@xterm/xterm/-/xterm-6.0.0.tgz) · `lib/xterm.js`, `css/xterm.css`, [license](../web/vendor/LICENSE-xterm)
  `sha512-TQwDdQGtwwDt+2cgKDLn0IRaSxYu1tSUjgKarSDkUM0ZNiSRXFpjxEsvc/Zgc5kq5omJ+V0a8/kIM2WD3sMOYg==`
- [@xterm/addon-fit 0.11.0](https://registry.npmjs.org/@xterm/addon-fit/-/addon-fit-0.11.0.tgz) · `lib/addon-fit.js`, [license](../web/vendor/LICENSE-addon-fit)
  `sha512-jYcgT6xtVYhnhgxh3QgYDnnNMYTcf8ElbxxFzX0IZo+vabQqSPAjC3c1wJrKB5E19VwQei89QCiZZP86DCPF7g==`

## Typefaces

The interface serves unmodified Latin and Cyrillic WOFF2 subsets locally. Both variable families use the SIL Open Font License 1.1.

- [Onest](../web/fonts/LICENSE-onest.txt) · `@fontsource-variable/onest` 5.3.1
- [Sofia Sans Extra Condensed](../web/fonts/LICENSE-sofia-sans-extra-condensed.txt) · `@fontsource-variable/sofia-sans-extra-condensed` 5.3.0

## Runtime

The host and the pinned official Python image provide Python, Bash and system utilities. The source archive includes no Docker layers or browser engines. Third-party software retains its own licenses.
