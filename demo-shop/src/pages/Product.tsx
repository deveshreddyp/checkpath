import { useState } from 'react';
import type { Page } from '../App.tsx';
import type { Fault } from '../faults.ts';
import { Heading } from './Heading.tsx';

type Props = { goTo: (page: Page) => void; fault: Fault | null };

export function Product({ goTo, fault }: Props) {
  const [added, setAdded] = useState(false);

  return (
    <>
      <Heading>Blue ceramic cup</Heading>
      <p>Price: €12.00</p>
      {fault === 'add-to-cart-div' ? (
        // Planted fault: works with a mouse only.
        <div className="option" onClick={() => setAdded(true)}>
          Add to cart
        </div>
      ) : (
        <button type="button" onClick={() => setAdded(true)}>
          Add to cart
        </button>
      )}
      <p role="status">{added ? 'Added to your cart.' : ''}</p>
      {added && (
        <button type="button" onClick={() => goTo('cart')}>
          View cart
        </button>
      )}
    </>
  );
}
