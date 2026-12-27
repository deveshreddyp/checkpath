import type { Page } from '../App.tsx';
import { Heading } from './Heading.tsx';

export function Cart({ goTo }: { goTo: (page: Page) => void }) {
  return (
    <>
      <Heading>Your cart</Heading>
      <p>1 × Blue ceramic cup, €12.00</p>
      <button type="button" onClick={() => goTo('checkout')}>
        Checkout
      </button>
    </>
  );
}
