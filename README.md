# dmv-ca-quiz

A standalone, password-free California DMV practice quiz, extracted from
[dtp-ask](https://github.com/oscoDOTblog/dtp-ask). 200 multiple-choice questions
based on the California Driver's Handbook, with answer explanations, shuffled
answers, a shuffle-remaining mode, missed-question review, and a light/dark
theme. Progress (missed-question counts and theme) is stored in the browser.

Unofficial practice based on the California Driver's Handbook, California
Department of Motor Vehicles, licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar)
(and disable Vetur).

## Type Support for `.vue` Imports in TS

TypeScript cannot handle type information for `.vue` imports by default. The
`vue-tsc` binary is used for type-checking instead of `tsc`.

## Project Setup

```sh
npm install
```

Requires Node `^22.18.0` or `>=24.12.0`.

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Type-Check, Compile and Minify for Production

```sh
npm run build
```

### Run Unit Tests

```sh
npm run test:unit -- --run
```

### Lint / Format

```sh
npm run format
```
