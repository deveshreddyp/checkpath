[← Back to the README](../README.md)

# Results

## Demo shop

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

## A real shop (Spree)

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
