[← Back to the README](../README.md)

# How it works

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
| [`src/browser`](../src/browser) | Reads the focused control from Chromium |
| [`src/journey`](../src/journey) | Keyboard actions, the journey and the runner |
| [`src/detect`](../src/detect) | Finds the element that causes a block |
| [`src/agent`](../src/agent) | Lets a model steer through an unfamiliar shop |
| [`src/fix`](../src/fix) | Writes a fix and applies it for the retest |
| [`src/report`](../src/report) | The HTML report |
| [`src/cli`](../src/cli) | The command line |
| [`site`](../site) | The live page, the case study and the video. `npm run site` builds it, `npm run video` records it again |
| [`demo-shop`](../demo-shop) | A React shop with a fault that can be switched on |
| [`tests`](../tests) | Unit tests and full browser journeys |

Built with TypeScript, Playwright, React, Vite and Vitest.
