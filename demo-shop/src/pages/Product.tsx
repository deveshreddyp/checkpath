import { useState } from 'react';
import type { Page } from '../App.tsx';
import { Heading } from './Heading.tsx';

export function Product({ goTo }: { goTo: (page: Page) => void }) {
  const [added, setAdded] = useState(false);

  return (
    <>
      <Heading>Blue ceramic cup</Heading>
      <p>Price: €12.00</p>
      <button type="button" onClick={() => setAdded(true)}>
        Add to cart
      </button>
      <p role="status">{added ? 'Added to your cart.' : ''}</p>
      {added && (
        <button type="button" onClick={() => goTo('cart')}>
          View cart
        </button>
      )}
    </>
  );
}
