import type { Page } from '../App.tsx';
import type { Fault } from '../faults.ts';
import { Heading } from './Heading.tsx';

type Props = { goTo: (page: Page) => void; fault: Fault | null };

export function Cart({ goTo, fault }: Props) {
  return (
    <>
      <Heading>Your cart</Heading>
      <p>1 × Blue ceramic cup, €12.00</p>
      <button type="button" onClick={() => goTo('checkout')}>
        {/* Planted fault: an icon alone gives the button no name to read out. */}
        {fault === 'unnamed-button' ? <span aria-hidden="true">🛒 →</span> : 'Checkout'}
      </button>
    </>
  );
}
