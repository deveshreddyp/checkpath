import { useState } from 'react';
import { activeFault, activeHarmless } from './faults.ts';
import { Cart } from './pages/Cart.tsx';
import { Checkout } from './pages/Checkout.tsx';
import { Payment } from './pages/Payment.tsx';
import { Product } from './pages/Product.tsx';

export type Page = 'product' | 'cart' | 'checkout' | 'payment';

export function App() {
  // Pages change without a reload, so the fault setting stays for the whole journey.
  const [fault] = useState(() => activeFault(window.location.search));
  const [harmless] = useState(() => activeHarmless(window.location.search));
  const [page, setPage] = useState<Page>('product');

  return (
    <main>
      {harmless === 'extra-links' && (
        <nav>
          <a href="#help">Skip to help</a> <a href="#returns">Returns</a> <a href="#contact">Contact us</a>
        </nav>
      )}
      {page === 'product' && <Product goTo={setPage} fault={fault} />}
      {page === 'cart' && <Cart goTo={setPage} fault={fault} harmless={harmless} />}
      {page === 'checkout' && <Checkout goTo={setPage} fault={fault} harmless={harmless} />}
      {page === 'payment' && <Payment />}
    </main>
  );
}
