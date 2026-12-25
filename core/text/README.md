# text

Text the way JavaScript has it, for everything that must agree with notes, marks, undo steps and files the old app
made. Depend on `text`; the names are in the namespace `js`, because nearly every caller has a variable named `text`.

A text is `[u16]` to read and `Vec<u16>` to own: UTF-16 units, so every offset is the one JavaScript would give.

- `units.blood`: `units("...")` from `str`, `is(text, "...")` to compare with one, `to_utf8`, `from_utf8`, `push`,
  `slice`, `split`, `join`, `replace_all`, `to_lf`, code points.
- `find.blood`: `index_of`, `last_index_of`, `includes`, `starts_with`, `ends_with`, `common_prefix`, `common_suffix`.
- `space.blood`: `is_space` (`\s`), `trim`, `trim_start`, `trim_end`.
- `case.blood`: `to_lower_case`, `ends_with_any_case`.
- `marks.blood`: `without_marks`, which is NFD with every `\p{M}` taken out. Search folds with this and `đ` to `d`.
- `uri.blood`: `encode_uri_component`, `decode_uri_component`, `UriError`.
- `number.blood`: `number_to_str` (`String(x)`), `to_base36`.
- `json.blood`: the value `Json`; `Json.parse`, `Json.stringify`, `get`, `Json.Fields.set`.

## How it differs from `str`

- A lone surrogate is a unit like any other and stays. `str` cannot hold one: `to_utf8` turns it into U+FFFD.
- `len()` and offsets count UTF-16 units, not bytes: `đ` is 1, `🦁` is 2.
- White space takes in U+FEFF and leaves out U+0085.

## How it differs from JavaScript

- `Json.parse` refuses more than 1000 levels of nesting; the reason is at `MAX_DEPTH`.
- `to_lower_case` uses the standard library's Unicode 18 letters. Bun 1.4.5 has Unicode 17 and leaves 20 capitals alone
  that are new in 18: U+A7DD, A7E2, AB6C, AB6D, 1DF40, 1DF48, 1DF4A, 1DF4D, 1DF51, 1DF68, 1DF6A, 1DF6C, 1DF6E, 1DF72,
  1DF74, 1DF76, 1DF78, 1DF7A, 1DF7C and 1DF7E. Every other code point agrees.
- `unicode_data.blood` is Unicode 17, read out of Bun 1.4.5, because `std` has no table of marks or decompositions.

`vectors_tests.blood` holds inputs with the answers Bun gave.
