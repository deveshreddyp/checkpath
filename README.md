# Checkpath

![Checkpath: can a blind customer finish your checkout? The problem: one control that only works with a mouse stops a blind customer from buying, while the shop looks fine to everyone else. How we solve it: try to buy something using only the keyboard; name the step, and where possible the element, that blocks it; suggest a fix, apply it in the browser and test again.](docs/banner.png)

**[Live page](https://muddasir03.github.io/checkpath/)** ·
**[Case study](https://muddasir03.github.io/checkpath/case-study.html)** ·
**[Sample report](https://muddasir03.github.io/checkpath/report/report.html)** ·
**[Contribute](#contributing)** ·
**[Limitations](#limitations)**

Many blind people shop online with a **screen reader**, which reads the page aloud, and a
keyboard. A mouse is little use when you cannot see the pointer. If a control only works
with a mouse, they cannot buy.

Checkpath tries to buy something using only the keyboard. When it gets stuck, it reports
the step and the element in the way. The same barriers affect people who cannot use a
mouse for other reasons, such as a motor disability.

[![CI](https://github.com/muddasir03/checkpath/actions/workflows/ci.yml/badge.svg)](https://github.com/muddasir03/checkpath/actions/workflows/ci.yml)

![Two views of the same checkout. With a mouse, the customer clicks Standard delivery and reaches payment. A blind customer using the keyboard can Tab to Email and then to Continue to payment, but Tab skips both delivery options, so they cannot pay. Below, Checkpath reports the block, names the element responsible, suggests a fix and shows that the journey passes with it.](docs/overview.png)

*An illustration of the included demo shop. The delivery options are clickable `div`s:
they look like choices, but the Tab key never reaches them and nothing announces them as
choices.*

<details>
<summary>The report as text</summary>

```text
Result: blocked
Blocked at: Delivery method
Element:    fieldset > div:nth-of-type(2)
HTML:       <div class="option">○ Standard delivery</div>
Reason:     A mouse can click it, but the keyboard cannot reach it.
Before:     <div class="option">○ Standard delivery</div>
After:      <div class="option"><label><input type="radio" name="choice"> Standard delivery</label></div>
Retest:     passed with this fix applied in the browser.
```

</details>

## Why

Accessibility scanners check a page against rules. Checkpath asks a different question:
can the task actually be completed? It uses a real Chromium browser, presses real keys
and reads each focused control from the accessibility tree, the description of the page
that screen readers depend on.

## Status

All 6 planned parts are done. Read the [limitations](#limitations) before relying on a result.

It has completed the checkout on the included demo shop and on one open-source shop,
[Spree](#test-on-a-real-shop-spree), run locally. It has not been tried on other shops.

| Part | Work | Status |
|---|---|---|
| 1 | Demo shop and keyboard journey | Done |
| 2 | Name the element that causes the block | Done |
| 3 | AI agent for shops without a written script | Done |
| 4 | Suggest a fix, repeat the test, replay | Done |
| 5 | Test on an open-source shop | Done |
| 6 | Video, live page and case study | Done |

## Try it

Needs Node 24 or newer.

```bash
git clone https://github.com/muddasir03/checkpath.git
cd checkpath
npm ci
npx --no playwright install chromium
npm run shop                                   # leave running
```

In a second terminal:

```bash
npm run checkpath -- run "http://localhost:5173/"                  # passed
npm run checkpath -- run "http://localhost:5173/?fault=delivery"   # blocked
```

Each run writes `report.html`, `result.json` and one screenshot per key press to `output/`.

| Result | Meaning | Exit code |
|---|---|---|
| `passed` | The journey reached the payment page | 0 |
| `blocked` | The shop stopped the customer | 1 |
| `error` | The tool failed. This says nothing about the shop | 2 |

The journey stops on the payment page. It never places an order.

### Fix, retest and replay

When Checkpath knows a fix for the cause, it shows the code before and after, applies it
in the browser and runs the journey again. `passed` means the journey got past that step
with the fix in place.

| Cause | Suggested fix |
|---|---|
| A choice or button that only a mouse can use | A real radio button, checkbox or button inside it |
| A button with no name | An `aria-label` |

Checkpath cannot edit your source code. After you make the change there, check it with a
saved run. A replay uses no model and costs nothing:

```bash
npm run checkpath -- replay output/<earlier passed run>/result.json "http://localhost:5173/"
```

A replay needs the `result.json` of a run that passed.

### Let AI steer

For a shop without a written journey, let a model choose each step. It is given the page
as its accessibility tree and picks the next action from a fixed list. The keyboard code
carries it out.

**Free, on your own computer**, with [Ollama](https://ollama.com):

```bash
ollama pull qwen3:14b     # about 9 GB, once
ollama serve              # skip if Ollama is already running
npm run checkpath -- run "http://localhost:5173/" --ai local
```

Use `--model` to choose another Ollama model.

**Or with Claude Haiku 5.5**, using your own API key, billed to you:

```bash
cp .env.example .env      # then add your key
npm run checkpath -- run "http://localhost:5173/" --ai claude
```

- **Code fills the forms.** Fields it recognises on a checkout, and the box agreeing to
  terms, are filled by the tool itself, by keyboard. The model chooses everything else.
- **No guessing at nameless buttons.** A button without a name is not pressed.
- **The model never gives the verdict.** `blocked` needs proof: a real control the
  keyboard cannot reach, or an element only a mouse can use. If the model gets lost,
  the result is `error`.
- **It cannot order.** Order and pay buttons are refused, typed text comes from fixed
  made-up details, and the run stops at the payment page.
- **Limits.** A run stops after 30 actions, or about $0.10 with Claude. Change them
  with `--max-actions` and `--max-cost`.
- **Privacy.** A local model keeps page text on your computer. With Claude, the text of
  each page is sent to Anthropic. Screenshots are never sent.

### Measured on the demo shop

| Target | Goal | Written journey | Local model (`qwen3:14b`) |
|---|---|---|---|
| Planted faults reported as `blocked` | at least 8 of 10 | 10 of 10 | 8 of 10 |
| False alarms in 4 harmless cases and 10 correct runs | at most 1 | 0 | 0 |
| Correct shop passed | at least 9 of 10 | 10 of 10 | 10 of 10 |
| Guilty element named | no target | 4 of 10 | 5 of 10 |

| Add to the address | What is there | Written journey | Local model |
|---|---|---|---|
| `?fault=delivery` | Delivery options work with a mouse only | `blocked`, element named | `blocked`, element named |
| `?fault=unnamed-button` | The checkout button is only an icon, with no name | `blocked`, element named | `blocked`, element named |
| `?fault=keyboard-trap` | Tab cannot leave the email field | `blocked` | `blocked` |
| `?fault=add-to-cart-div` | "Add to cart" works with a mouse only | `blocked`, element named | `blocked`, element named |
| `?fault=checkout-span` | "Checkout" works with a mouse only | `blocked`, element named | `blocked`, element named |
| `?fault=continue-unfocusable` | Tab skips "Continue to payment" | `blocked` | `blocked` |
| `?fault=unlabelled-email` | The email field has no name | `blocked` | `error` (missed) |
| `?fault=unlabelled-radios` | The delivery options have no names | `blocked` | `error` (missed) |
| `?fault=hidden-button` | "Continue to payment" is hidden from screen readers | `blocked` | `blocked` |
| `?fault=terms-div` | A required "I agree" box works with a mouse only | `blocked` | `blocked`, element named |
| `?harmless=clickable-card` | A clickable card around a real radio button | `passed` | `passed` |
| `?harmless=named-icon` | An icon button that does have a name | `passed` | `passed` |
| `?harmless=extra-links` | Extra links before the page content | `passed` | `passed` |
| `?harmless=optional-box` | An optional checkbox | `passed` | `passed` |

Measured on an Apple M5 with 16 GB. A passing run takes about 1 s with the written
journey and 25 s with the model. Run it yourself with `npm run measure`, or
`npm run measure -- local`, while `npm run shop` is running.

How to read these numbers:

- The faults were listed before the first measurement. The written journey then found 7
  of 10, and two general bugs were fixed to reach 10. The demo shop is our own, so these
  figures say little about other shops.
- The model misses both fields that have no name. It reports `error`, not `blocked`,
  because the tool cannot prove the field was the barrier.
- Naming the element responsible works for only some kinds of fault.
- The model gives its most predictable answer, so the 10 correct runs are nearly identical.
- Claude Haiku 5.5 has not been measured.

### Safety

Checkpath opens only addresses on your own computer, and also refuses redirects and
links that lead elsewhere. For another website, add `--i-have-permission`, and only if
its owner has agreed in writing.

## Test on a real shop (Spree)

[Spree](https://spreecommerce.org) with its Next.js storefront, run on the same computer
with the local model. The goal was "Buy one product".

| Run | Result | What happened |
|---|---|---|
| First, tool unchanged | `blocked`, **false alarm** | The page changed while the model was thinking, and the tool blamed the shop |
| After the first fixes | `error` | The model never filled the email field |
| After code filled the forms, shop as set up | `error` | The test shop could not take an order from anyone |
| After correcting the shop, and again with the final code | `passed` | Reached "Place Order" by keyboard without pressing it, in under 90 s |

What the first runs led to: the tool waits for the page to settle, reads it in its real
order, fills the fields it recognises without the model, works dropdown lists and one-page
checkouts, and never judges from an old reading of the page.

The test shop's faults were in its setup, not in Spree: a United States market had been
added without any delivery zone, price or visible payment method. All three were
corrected. It ran in development mode.

A pass means this one path worked with a keyboard. It does not mean the shop is
accessible.

## How it works

```mermaid
flowchart LR
    A[Press a key] --> B[Read the focused control<br>from the accessibility tree]
    B --> C[Record it with a screenshot]
    C --> D{Found the control<br>for this step?}
    D -- Yes --> E[Use it and start<br>the next step]
    D -- No --> F{Has Tab come<br>full circle?}
    F -- No --> A
    F -- Yes --> G[Blocked]
    G --> H[Look for the element<br>that caused it]
    H --> I[Apply a fix in the browser<br>and run the journey again]
    E --> A
```

- Controls are found by **role and name**, never by CSS selector, so the journey cannot
  reach something a keyboard user could not.
- A radio group is a single Tab stop. The search moves inside it with the arrow keys.
- A safety limit on Tab presses produces `error`, never `blocked`.

### Finding the cause

After a `blocked` result, Checkpath:

1. Finds the elements that show the wanted name, ignoring symbols such as `○`.
2. Keeps those that listen for the mouse.
3. Rules out anything Tab reached, including an element inside or around it.
4. Names the element only if exactly one is left. Otherwise it says `cause not found`.

A button with no name shows no text to search for. If it is the only one, Checkpath gives
it a name and runs the journey again, and reports it only if that gets further.

The selector and HTML are also saved in `result.json`. They point to the element in the
page, not to the line in your source code.

### Project layout

| Folder | Job |
|---|---|
| [`src/browser`](src/browser) | Reads the focused control from Chromium |
| [`src/journey`](src/journey) | Keyboard actions, the journey and the runner |
| [`src/detect`](src/detect) | Finds the element that causes a block |
| [`src/agent`](src/agent) | Lets a model steer through an unfamiliar shop |
| [`src/fix`](src/fix) | Writes a fix and applies it for the retest |
| [`src/report`](src/report) | The HTML report |
| [`src/cli`](src/cli) | The command line |
| [`site`](site) | The live page, the case study and the video. `npm run site` builds it, `npm run video` records it again |
| [`demo-shop`](demo-shop) | A React shop with a fault that can be switched on |
| [`tests`](tests) | Unit tests and full browser journeys |

Built with TypeScript, Playwright, React, Vite and Vitest.

## Development

```bash
npm run typecheck
npm test
```

## Limitations

A result describes one keyboard path through one shop. It is a finding to check, not a
certificate.

**What it does not test**

- It is not a screen reader. It does not check what is announced, whether error messages are
  read out, reading order, visible focus, contrast, zoom or image descriptions.
- Only one purchase path, up to payment. The card form and placing the order are not tested.
- Only Chromium, at one desktop window size. No phones or touch.
- It does not sign in, solve CAPTCHAs or get past bot protection.

**Where it can fail**

- Controls inside embedded frames, such as many card and address widgets, and inside closed
  web components cannot be read. Looking for one ends in `error`.
- Menus and toolbars that are moved through with arrow keys are not handled.
- A mouse-only element is found only if it shows the wanted text and has its own mouse
  listener. A click handled by a parent element is not traced.
- A custom radio group whose choices cannot be read is walked through, which selects them.
- A button with no name is reported only if it is the only one on the page and naming it
  lets the journey get further. This is not tried on other websites.
- On a one-page checkout, it does not check for missing required fields inside web components.
- Only standard drop-down lists can be chosen from. Custom-built ones end in `error`.
- With the model, form fields and radio buttons that have no name are missed (`error`).
- The element responsible is named for only about half of the planted faults.
- A suggested fix is a patch tried in the browser, not a change to your source code. A
  passing retest does not mean it is the best fix. There is no fix for a keyboard trap.
- The guard that keeps the tool on your computer covers the pages it visits. Images and
  scripts on those pages can still come from elsewhere.

**Language and test details**

- English only. Form fields, the payment page and order buttons are recognised by English
  wording. **On a shop in another language it may not recognise an order button**, so use it
  only on a test shop that cannot take a real order.
- One set of made-up details, with a United States address.

**The AI model**

- The written journey works only on the demo shop. Any other shop needs a model.
- A small local model can get lost, and another model or shop may give other results.
- Claude Haiku 5.5 has not been measured.

**How far it has been proven**

- The demo shop is small and our own. One outside shop has been tried, on one path, in
  development mode, after its test setup was corrected.
- No blind person has tested the tool or its report yet.

## Contributing

**You are welcome here.** Whether you write code, test shops or use a screen reader, you can
help make shopping work for blind people.

- Start with a [good first issue](https://github.com/muddasir03/checkpath/contribute).
- Tell us about a wrong result or a barrier you meet, in [an issue](https://github.com/muddasir03/checkpath/issues).
- Want to join and build this with us? Open an issue and say hello.

See [CONTRIBUTING.md](CONTRIBUTING.md) to get set up.

## License

[MIT](LICENSE)
