/** Made-up details. Nothing else is ever typed into a shop. */
export const TEST_DATA = {
  email: 'test@example.com',
  'first name': 'Test',
  'last name': 'Customer',
  'full name': 'Test Customer',
  address: '1 Test Street',
  city: 'New York',
  state: 'New York',
  country: 'United States',
  postcode: '10001',
  phone: '212 555 0100',
} as const;

export type TestValue = keyof typeof TEST_DATA;
