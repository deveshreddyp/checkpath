/** Made-up details. Nothing else is ever typed into a shop. */
export const TEST_DATA = {
  email: 'test@example.com',
  'first name': 'Test',
  'last name': 'Customer',
  'full name': 'Test Customer',
  address: '1 Test Street',
  city: 'Berlin',
  postcode: '10115',
  phone: '030 0000000',
} as const;

export type TestValue = keyof typeof TEST_DATA;
