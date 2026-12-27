import { useState } from 'react';
import { Heading } from './Heading.tsx';

export function Payment() {
  const [ordered, setOrdered] = useState(false);

  return (
    <>
      <Heading>Payment</Heading>
      <p>This is a demo. No money is taken.</p>
      <button type="button" onClick={() => setOrdered(true)}>
        Place order
      </button>
      <p role="status">{ordered ? 'Order placed.' : ''}</p>
    </>
  );
}
