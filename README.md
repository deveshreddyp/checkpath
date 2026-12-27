# Checkpath

**Can a blind customer finish your checkout?**

Many blind people shop online with a **screen reader**, which reads the page aloud, and a
keyboard. A mouse is little use when you cannot see the pointer. If a control only works
with a mouse, they cannot buy.

Checkpath tries to buy something using only the keyboard. When it gets stuck, it reports
the step and the element in the way. The same barriers affect people who cannot use a
mouse for other reasons, such as a motor disability.

[![CI](https://github.com/muddasir03/checkpath/actions/workflows/ci.yml/badge.svg)](https://github.com/muddasir03/checkpath/actions/workflows/ci.yml)

![Two views of the same checkout. With a mouse, the customer clicks Standard delivery and reaches payment. A blind customer using the keyboard can Tab to Email and then to Continue to payment, but Tab skips both delivery options, so they cannot pay. Below, Checkpath reports the block and names the element responsible.](docs/overview.png)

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
```

</details>

## Why

Accessibility scanners check a page against rules. Checkpath asks a different question:
can the task actually be completed? It uses a real Chromium browser, presses real keys
and reads each focused control from the accessibility tree, the description of the page
that screen readers depend on.

## Status

Early development. Parts 1 and 2 of 6 are complete.

| Part | Work | Status |
|---|---|---|
| 1 | Demo shop and keyboard journey | Done |
| 2 | Name the element that causes the block | Done |
| 3 | AI agent for shops without a written script | Planned |
| 4 | Suggest a fix, repeat the test, replay | Planned |
| 5 | Test on an open-source shop | Planned |
| 6 | Video, live page and case study | Planned |

Today it runs a hand-written journey through the included demo shop. It does not yet
work on other shops.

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

Each run writes `result.json` and one screenshot per key press to `output/`.

| Result | Meaning | Exit code |
|---|---|---|
| `passed` | The journey reached the payment page | 0 |
| `blocked` | The shop stopped the customer | 1 |
| `error` | The tool failed. This says nothing about the shop | 2 |

The journey stops on the payment page. It never places an order.

### Cases in the demo shop

| Add to the address | What is wrong | Result |
|---|---|---|
| `?fault=delivery` | Delivery options are clickable `div`s | `blocked`, element named |
| `?fault=unnamed-button` | The checkout button is only an icon, with no name | `blocked`, cause not found |
| `?fault=keyboard-trap` | Tab cannot leave the email field | `blocked`, cause not found |
| `?harmless=clickable-card` | Nothing: a clickable card around a real radio button | `passed` |

### Safety

Checkpath opens only addresses on your own computer, and also refuses redirects and
links that lead elsewhere. For another website, add `--i-have-permission`, and only if
its owner has agreed in writing.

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

The selector and HTML are also saved in `result.json`. They point to the element in the
page, not to the line in your source code.

### Project layout

| Folder | Job |
|---|---|
| [`src/browser`](src/browser) | Reads the focused control from Chromium |
| [`src/journey`](src/journey) | Keyboard actions, the journey and the runner |
| [`src/detect`](src/detect) | Finds the element that causes a block |
| [`src/cli`](src/cli) | The command line |
| [`demo-shop`](demo-shop) | A React shop with a fault that can be switched on |
| [`tests`](tests) | Unit tests and full browser journeys |

Built with TypeScript, Playwright, React, Vite and Vitest.

## Development

```bash
npm run typecheck
npm test
```

## Limits

- It tests keyboard access and the accessibility tree. It does not use a real screen
  reader and cannot replace testing with disabled people.
- A pass means only that this journey could be completed. It does not mean a page is
  accessible or legally compliant.
- The cause is found only if the element shows the wanted text and has its own mouse
  listener. Icon buttons, click handling on a parent, iframes and shadow DOM are not
  covered.
- A radio group is passed over untouched only if its choices can be read from standard
  HTML or ARIA markup. Other custom groups are walked, which selects their choices.
- The safety guard covers the pages the journey visits. Files a page loads, such as
  images and scripts, can still come from elsewhere.

## License

[MIT](LICENSE)
