# Human Decision Notes

Complete this file yourself after you finish the code and tests.

Do not ask an AI agent to draft this file. Short, plain, imperfect writing is
preferred over polished generic text. We may ask you about any answer here
during review.

## 1. What I changed

For each of the four issues, 2-4 sentences: the actual code change and the
file it landed in.

- Gray tint: `src/theme/ThemeProvider.tsx` was merging semantic tokens before global tokens, so `--ev-gray-*` from the fixed global layer overwrote the brand-generated gray ramp. I changed the runtime layer order to global -> semantic -> component, matching the token contract tests, so gray tint selections reach the CSS variables.
- Station card selected state: `src/components/molecules/molecules.css` referenced `--ev-card-selected-boder`, a misspelled token name, so the selected ring had no color. I corrected it to `--ev-card-selected-border`, added the selected lift transform, and added `src/components/molecules/molecules.css` to Volt's `cssFiles` so the CSS contract now checks this file.
- Station detail JSX export: `src/composer/codegen.ts` imported every fixture from the module belonging to the first fixture name. Station detail uses `SAMPLE_PRICE_BANDS` from `../components/data` and `SAMPLE_TARIFF_NOTES` from `../components/tariffs`, so I grouped fixture imports by source module.
- Theme leakage: `src/theme/ThemeProvider.tsx` initialized theme state from `storageKey` only once, so changing libraries kept the previous library's brand in memory. I made theme state carry its storage key, reload when the key changes, and skip persistence while it is still holding the old key's state.

## 2. Evidence I used

List the files, tests or commands that convinced you what the correct behavior
should be.

| File or command | What I learned |
|---|---|
| `ISSUE.md` | The four user-visible symptoms and acceptance criteria. |
| `src/theme/ThemeProvider.tsx` | Runtime token order and theme persistence were the source of issues 1 and 4. |
| `src/tokens/css-contract.test.ts` | The intended layer order was already global -> semantic -> component, but runtime did not match it. |
| `src/components/molecules/molecules.css` | The selected card used a misspelled CSS variable and lacked a selected transform. |
| `src/libraries/volt/index.ts` | Volt's CSS contract list omitted `molecules.css`, which let the typo pass. |
| `src/composer/codegen.ts` and `src/libraries/volt/composer/seed.ts` | Station detail combined fixtures from two modules, but codegen emitted one combined import. |
| `npm test` / `npm run build` | Regression tests and TypeScript/build verification passed after the fixes. |

## 3. A suggestion I rejected or narrowed

Record one suggestion or assumption you did not accept as written. Where did it
come from — an AI tool, a comment, a document, your own first instinct? What
evidence contradicted or limited it, and what did you do instead?

My first instinct for the theme leak was to force a React remount with `key={library.id}` around `ThemeProvider`. That would hide the symptom in the two current app roots, but `ThemeProvider` already exposes `storageKey` as a prop and should behave correctly when that prop changes. I fixed the provider's state transition instead, and added a helper-level test that switches from a Volt key to an Atlas key.

## 4. Verification

Paste the exact commands you personally ran and their result.

- `npm install` -> completed successfully; npm reported existing audit warnings, which I did not change.
- `npm test` before edits -> 16 files passed, 278 tests passed.
- `npm test` after edits -> 17 files passed, 282 tests passed.
- `npm run build` -> `tsc --noEmit && vite build` completed successfully. Vite reported the existing large chunk warning.

## 5. Remaining risk

What is one case you would test next, and why?

I would add a browser-level integration test for switching libraries in both `/` and `/composer.html` after changing all theme controls. The helper tests cover the state transition, but a browser test would catch any wiring mistake between `LibraryProvider`, `ThemePanel`, and `ThemeProvider`.

## 6. How I directed the investigation

Describe one moment when you redirected an AI tool, another tool, or your own
initial approach. State the instruction or question that changed the direction,
and the repository evidence you made it use. If you did not use AI, describe how
you stopped yourself implementing the first plausible fix.

I redirected from checking the visible ThemePanel controls to comparing runtime token order against the contract tests. `css-contract.test.ts` built layers as global -> semantic -> component, while `ThemeProvider.tsx` used semantic -> global -> component; that explained why the control changed state but the visible gray ramp stayed fixed. That evidence kept the fix in the provider instead of in the panel UI.

## 7. Test-suite audit

Answer the four questions in Part 2 of `TASK.md`.

**7a. How many of the 278 tests would fail if the thing they test were broken?**
Give a number and the method you used.

Roughly 149 of the original 278. My method was to read the test files and count tests as trustworthy only when they asserted an exact value, alias, emitted string, storage key, import, semantic contract, or negative constraint that would fail for the named behavior. I did not count the 120 generated "renders component with defaultProps" smoke tests, broad seed "renders/generates something" checks, or inventory/count tests as proving the behavior their names imply.

**7b. Which tests would you not trust, and why?**

I would not trust the default-render loops in `src/composer/registry.test.tsx`, `src/libraries/atlas-web/composer/composer.test.tsx`, and `src/libraries/atlas-charge/composer/composer.test.tsx` beyond "does not throw and emits non-empty HTML." I also would not trust seed/codegen tests that only check `export function` or HTML length, because Station detail proved generated code can look non-empty and still import from the wrong module. Before my fix, I also would not trust the CSS contract as complete for Volt because the manifest omitted `molecules.css`.

**7c. Would the suite have caught each of the four bugs?** For each: yes or no,
and what specifically let it through.

- #1 Gray tint: no. The token tests proved generated gray scales exist, but no test checked the runtime merge order used by `ThemeProvider`.
- #2 Station selected state: no. The CSS contract would have caught the bad variable, but Volt did not include `molecules.css` in `cssFiles`, and no visual/style test asserted the selected card ring or lift.
- #3 Station detail JSX: no. Existing codegen tests covered fixtures from one module at a time, and seed-screen tests only checked that JSX generation did not throw.
- #4 Theme leakage: no. Storage tests covered composer documents per library, but there was no ThemeProvider test for changing `storageKey` after mount.

**7d. One day to make this suite honest — what do you change first?**

I would replace the broad default-render smoke loops with focused contract tests for each high-value pathway: CSS files listed by each library, generated JSX compiled against its imports, ThemeProvider library switching, and a small set of component state styles. That gives fewer but sharper tests, and it would have caught all four reports.
