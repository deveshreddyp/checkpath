import { useState, type FormEvent } from 'react';
import type { Page } from '../App.tsx';
import { hasClickableCard, type Fault } from '../faults.ts';
import { Heading } from './Heading.tsx';

// "Standard" is deliberately second, so the keyboard journey has to use the arrow keys.
const OPTIONS = ['Express delivery', 'Standard delivery'];

type Props = { goTo: (page: Page) => void; fault: Fault | null };

export function Checkout({ goTo, fault }: Props) {
  const [delivery, setDelivery] = useState('');
  const [error, setError] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (delivery === '') setError('Choose a delivery method.');
    else goTo('payment');
  }

  return (
    <>
      <Heading>Checkout</Heading>
      <form onSubmit={submit}>
        <label>
          Email{' '}
          <input
            type="email"
            name="email"
            required
            // Planted fault: Tab is swallowed, so focus can never leave this field.
            onKeyDown={(event) => {
              if (fault === 'keyboard-trap' && event.key === 'Tab') event.preventDefault();
            }}
          />
        </label>
        <fieldset>
          <legend>Delivery method</legend>
          {OPTIONS.map((option) => {
            if (fault === 'delivery') {
              // Planted fault: works with a mouse, but has no role and cannot get keyboard focus.
              return (
                <div key={option} className="option" onClick={() => setDelivery(option)}>
                  {delivery === option ? '◉' : '○'} {option}
                </div>
              );
            }
            const radio = (
              <label key={option} className="option">
                <input
                  type="radio"
                  name="delivery"
                  value={option}
                  checked={delivery === option}
                  onChange={() => setDelivery(option)}
                />{' '}
                {option}
              </label>
            );
            // Harmless: the whole card is clickable, but the real radio is still there.
            return hasClickableCard(window.location.search) ? (
              <div key={option} onClick={() => setDelivery(option)}>
                {radio}
              </div>
            ) : (
              radio
            );
          })}
        </fieldset>
        <p role="alert">{error}</p>
        <button type="submit">Continue to payment</button>
      </form>
    </>
  );
}
