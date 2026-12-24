# Hebrew handwriting (cursive)

Modern Israeli handwriting (כתב יד) looks very different from printed letters. Hebrew90 never
substitutes printed glyphs for handwritten ones and never synthesises letter shapes.

## Bundled font

The app ships **Ktav Yad CLM** (Medium Italic, v1.01, 2024) by Maxim Iorsh from the
[Culmus project](https://culmus.sourceforge.io/fancy/):

- file: `public/fonts/hebrew-cursive.otf` (loaded at runtime and cached for offline use);
- licence: **GNU GPL v2** (as stated in the font's own copyright record; no separate font exception is declared);
- source, change log and full licence text: `third_party/ktav-yad-clm/`;
- licence notice served next to the font: `public/fonts/hebrew-cursive.LICENSE.txt`.

The font is redistributed unmodified as a separate file; the MIT-licensed app code only loads it.
All 22 letters and 5 final forms were checked visually against standard Israeli cursive.

With the font present the app shows cursive forms in the alphabet table, cards and letter details,
enables "printed → handwritten" and "handwritten → printed" quizzes, and offers a cursive tracing
guide on the handwriting canvas.

## Fallback

If `public/fonts/hebrew-cursive.otf` is removed, the app detects it, shows a notice and disables the
handwriting-specific exercises instead of showing inaccurate shapes.

## Limitations

Handwriting is **not** automatically recognised: on the canvas you compare your writing with the sample.
