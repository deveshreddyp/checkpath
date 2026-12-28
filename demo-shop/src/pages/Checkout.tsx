import { useState, type FormEvent, type ReactNode } from 'react';
import type { Page } from '../App.tsx';
import type { Fault, Harmless } from '../faults.ts';
import { Heading } from './Heading.tsx';

// "Standard" is deliberately second, so the keyboard journey has to use the arrow keys.
const OPTIONS = ['Express delivery', 'Standard delivery'];

type Props = { goTo: (page: Page) => void; fault: Fault | null; harmless: Harmless | null };

type FieldProps = { labelled: boolean; className?: string; children: ReactNode };

function Field({ labelled, className, children }: FieldProps) {
  const Tag = labelled ? 'label' : 'div';
  return <Tag className={className}>{children}</Tag>;
}

export function Checkout({ goTo, fault, harmless }: Props) {
  const [agreed, setAgreed] = useState(false);
  const [delivery, setDelivery] = useState('');
  const [error, setError] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (delivery === '') setError('Choose a delivery method.');
    else if (fault === 'terms-div' && !agreed) setError('Agree to the terms.');
    else goTo('payment');
  }

  return (
    <>
      <Heading>Checkout</Heading>
      <form onSubmit={submit}>
        {/* Planted fault: the word "Email" is only next to the field, so it has no name. */}
        <Field labelled={fault !== 'unlabelled-email'}>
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
        </Field>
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
              // Planted fault (unlabelled-radios): the text is not tied to its button.
              <Field key={option} className="option" labelled={fault !== 'unlabelled-radios'}>
                <input
                  type="radio"
                  name="delivery"
                  value={option}
                  checked={delivery === option}
                  onChange={() => setDelivery(option)}
                />{' '}
                {option}
              </Field>
            );
            // Harmless: the whole card is clickable, but the real radio is still there.
            return harmless === 'clickable-card' ? (
              <div key={option} onClick={() => setDelivery(option)}>
                {radio}
              </div>
            ) : (
              radio
            );
          })}
        </fieldset>
        {fault === 'terms-div' && (
          // Planted fault: a required agreement that only a mouse can tick.
          <div className="option" onClick={() => setAgreed(!agreed)}>
            {agreed ? '☑' : '☐'} I agree to the terms
          </div>
        )}
        {harmless === 'optional-box' && (
          <label className="option">
            <input type="checkbox" /> Send me offers
          </label>
        )}
        <p role="alert">{error}</p>
        <button
          type="submit"
          // Planted faults: one is skipped by Tab, the other is silent to a screen reader.
          tabIndex={fault === 'continue-unfocusable' ? -1 : undefined}
          aria-hidden={fault === 'hidden-button' || undefined}
        >
          Continue to payment
        </button>
      </form>
    </>
  );
}
