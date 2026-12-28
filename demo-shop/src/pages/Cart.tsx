import type { Page } from '../App.tsx';
import type { Fault, Harmless } from '../faults.ts';
import { Heading } from './Heading.tsx';

type Props = { goTo: (page: Page) => void; fault: Fault | null; harmless: Harmless | null };

export function Cart({ goTo, fault, harmless }: Props) {
  return (
    <>
      <Heading>Your cart</Heading>
      <p>1 × Blue ceramic cup, €12.00</p>
      {fault === 'checkout-span' ? (
        // Planted fault: works with a mouse only.
        <span className="option" onClick={() => goTo('checkout')}>
          Checkout
        </span>
      ) : harmless === 'named-icon' ? (
        // Harmless: only an icon to look at, but it has a name to read out.
        <button type="button" aria-label="Checkout" onClick={() => goTo('checkout')}>
          <span aria-hidden="true">🛒 →</span>
        </button>
      ) : (
        <button type="button" onClick={() => goTo('checkout')}>
          {/* Planted fault: an icon alone gives the button no name to read out. */}
          {fault === 'unnamed-button' ? <span aria-hidden="true">🛒 →</span> : 'Checkout'}
        </button>
      )}
    </>
  );
}
