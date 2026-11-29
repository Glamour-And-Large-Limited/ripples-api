import { UnprocessableEntityException } from '@nestjs/common';
import { ownedImageKeys } from '../media/media-key.js';
import {
  availabilityFromLabel,
  propertyKindFromType,
} from './developments.service.js';

const userId = '11111111-1111-4111-8111-111111111111';

describe('development listing mapping', () => {
  it('maps catalog property types onto listing kinds', () => {
    expect(propertyKindFromType('Apartment')).toBe('apartment');
    expect(propertyKindFromType('Land')).toBe('land');
    expect(propertyKindFromType('Commercial')).toBe('commercial');
    expect(propertyKindFromType('Duplex')).toBe('house');
    expect(propertyKindFromType('House')).toBe('house');
  });

  it('treats available labels as available listings', () => {
    expect(availabilityFromLabel('Available')).toBe('available');
    expect(availabilityFromLabel('Available now')).toBe('available');
    expect(availabilityFromLabel('Reserved')).toBe('reserved');
    expect(availabilityFromLabel('Sold')).toBe('sold');
    expect(availabilityFromLabel('Coming soon')).toBe('unavailable');
  });

  it('rejects listing photos that belong to another account', () => {
    expect(() =>
      ownedImageKeys(userId, [
        `media/listings/someone-else/listing-photo/${userId}.jpg`,
      ]),
    ).toThrow(UnprocessableEntityException);
  });
});
