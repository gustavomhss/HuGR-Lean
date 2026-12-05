# Turborepo task logs

Original workspace scripts generated these logs on macOS Intel with Node
22.17.1, npm 10.9.2, Turborepo 2.9.6, ESLint 9.37.0 and TypeScript 5.9.3.
The workspace has `@lean/api`, `@lean/shared` and `@lean/web`. Every package runs
`eslint index.js` and `tsc --noEmit --allowJs index.js`. ESLint reports
`no-unused-vars` as a warning. Two packages have an unused variable.

Capture used `turbo run lint build --log-prefix=task` with `--log-order=stream`
and `--log-order=grouped`. Both commands exited zero and stdout was read to EOF.
Stderr was the single Turbo version banner. The only edit to stdout was replacing
the capture's temporary absolute workspace root with `/project`. Hashes of
the resulting bytes are in `cases.json`. The original SHA-256 values were
`8bedfcd4d9af2e1793d2ea02face69ee07cac692df73623431facfb5314f9ee0` (stream) and
`c6d8370fe76b9807c730ef2c29d9f9c7c17924b25dcb1cfc08b1906144c604d5` (grouped).

The expected views were assembled independently by retaining the first prefix
in each consecutive block, copying one warning example from each lint package
into the index, and leaving every payload in its original task order. The packages are
native test producers. The fixture contains generated output and no upstream
source or executables.
