# js

Text with the results of JavaScript, for everything that must agree with the marks, undo steps, addresses and files that
the old notes app saved. It is Blood through and through; only the results are JavaScript's.

A text is `[u16]` to read and `Vec<u16>` to own: UTF-16 units, so every offset is the one JavaScript would give.

- `units.blood`: `units("...")` from `str`, `is(text, "...")` to compare with one, `to_utf8`, `from_utf8`, `push`,
  `slice`, `split`, `join`, `replace_all`, `to_lf`, `next_code_point`.
- `find.blood`: `index_of`, `last_index_of`, `includes`, `starts_with`, `ends_with`, `common_prefix`, `common_suffix`.
- `space.blood`: `is_space` (`\s`), `trim`, `trim_start`, `trim_end`.
- `case.blood`: `to_lower_case`, `push_lower_case`, `ends_with_any_case`.
- `marks.blood`: `without_marks`, `push_without_marks`: NFD with every `\p{M}` taken out.
- `uri.blood`: `encode_uri_component`, `decode_uri_component`.
- `number.blood`: `number_to_str` (`String(x)`), `to_base36`.
- `json.blood`: the value `Json`; `Json.parse`, `Json.stringify`, `Json.object`, `get`.

No argument makes any of these trap: an offset past the end counts as the end, and what can fail says so in its type.

## Which JSON

`js.Json` is for the saved state of notes and nothing else. Its strings can hold half an emoji, which the 32 units kept
around a mark sometimes start or end with; `std.json` would turn that half into U+FFFD and the mark would lose its place.
Actions, settings, MCP and everything new use `@derive(std.Json)`.

Nesting has no limit, but it costs memory: a million levels, a text of 2 to 6 million units, take up to 560 MB in wasm,
which never gives memory back. Whoever reads JSON from outside limits its size before parsing, and says so when it
refuses one.

## Names of files

Nothing here sorts names. The engine of Notes does, and clients keep its order.

## How it differs from `str`

- A lone surrogate is a unit like any other and stays. `str` cannot hold one: `to_utf8` turns it into U+FFFD.
- `len()` and offsets count UTF-16 units, not bytes: `đ` is 1, `🦁` is 2.
- White space takes in U+FEFF and leaves out U+0085.

## Unicode

Letters are those of Unicode 18, the version of Blood's `std`. An engine with an older version treats what is new in 18
as unknown, so Bun 1.4.5 and Chrome 158, which have 17, give the same results for every code point that 17 has.

`std` has no public table of marks, decompositions or cased letters. `unicode_data.blood` has them, written by
`tools/unicode-tables` from the files Unicode publishes. Run that again when `std.text.unicode_version()` changes.

## Tests

`wide_tests.blood` checks each loop that takes 16 units at a time against one that takes one. `vectors_tests.blood` holds
answers of Bun; the title of a test is the JavaScript that gives them. `letters_tests.blood` has one checksum over every
code point, which a new Unicode version changes.
