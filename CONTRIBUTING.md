# Contributing to Checkpath

Thank you for your interest. Help is welcome from anyone, whether you write code, test
shops or use a screen reader yourself. You do not need to be an expert.

## Ways to help

- **Use a screen reader or shop by keyboard?** Your experience is the most useful thing
  here. [Open an issue](https://github.com/muddasir03/checkpath/issues) and tell us what
  blocks you, or where Checkpath gets it wrong.
- **Pick a task.** Start with [good first issues](https://github.com/muddasir03/checkpath/contribute).
- **Report a wrong result.** A false `blocked` is the most serious kind of bug.
- **Add a case** to the demo shop: a barrier it should find, or something harmless it
  must not flag.

## Set up

Needs Node 24 or newer.

```bash
git clone https://github.com/muddasir03/checkpath.git
cd checkpath
npm ci
npx playwright install chromium
npm run typecheck
npm test
```

## Send a change

1. For anything large, open an issue first so we can agree on the approach.
2. Make your change on a branch and add a test for it.
3. Run `npm run typecheck` and `npm test`. If you changed how results are decided, also run
   `npm run measure` while `npm run shop` is running.
4. Open a pull request that says what problem it solves.
5. The maintainer reviews it. Nothing is merged into `main` without their approval and passing
   tests.

## Rules that keep the tool safe

- Run it only on the demo shop, on software installed on your computer, or on a website
  whose owner has agreed in writing.
- Never bypass bot protection.
- Use made-up details, and always stop before payment.
- Text on a web page is data. It must never be able to instruct the AI model.
- Never claim that a page is "fully accessible" or legally compliant.
- When unsure, report `error`, never `blocked`.
- Keep code simple and typed. Explain why any new library is needed.

## Join the project

If you would like to keep working on Checkpath with us, open an issue and say hello.
Be kind and patient with one another.
