import { useState } from 'react';
import { activeFault } from './faults.ts';
import { Cart } from './pages/Cart.tsx';
import { Checkout } from './pages/Checkout.tsx';
import { Payment } from './pages/Payment.tsx';
import { Product } from './pages/Product.tsx';

export type Page = 'product' | 'cart' | 'checkout' | 'payment';

export function App() {
  // Pages change without a reload, so the fault setting stays for the whole journey.
  const [fault] = useState(() => activeFault(window.location.search));
  const [page, setPage] = useState<Page>('product');

  return (
    <main>
      {page === 'product' && <Product goTo={setPage} />}
      {page === 'cart' && <Cart goTo={setPage} fault={fault} />}
      {page === 'checkout' && <Checkout goTo={setPage} fault={fault} />}
      {page === 'payment' && <Payment />}
    </main>
  );
}
