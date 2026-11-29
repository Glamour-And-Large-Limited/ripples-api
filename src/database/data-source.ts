import { existsSync } from 'node:fs';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { OtpChallenge } from '../modules/auth/otp-challenge.entity.js';
import { RevokedAccessToken } from '../modules/auth/revoked-access-token.entity.js';
import { Amenity } from '../modules/amenities/amenity.entity.js';
import { PropertyConversation } from '../modules/engagements/conversation.entity.js';
import { PropertyConversationMessage } from '../modules/engagements/conversation-message.entity.js';
import { PropertyInspection } from '../modules/engagements/inspection.entity.js';
import { PropertyInquiry } from '../modules/engagements/inquiry.entity.js';
import { PropertyMessageReaction } from '../modules/engagements/message-reaction.entity.js';
import { PropertyOffer } from '../modules/engagements/offer.entity.js';
import { PropertyRentalApplication } from '../modules/engagements/rental-application.entity.js';
import { Note } from '../modules/notes/note.entity.js';
import { UserNotification } from '../modules/notifications/notification.entity.js';
import { Development } from '../modules/developments/development.entity.js';
import { DevelopmentUnit } from '../modules/developments/development-unit.entity.js';
import { DevelopmentUnitType } from '../modules/developments/development-unit-type.entity.js';
import { Property } from '../modules/properties/property.entity.js';
import { SavedProperty } from '../modules/properties/saved-property.entity.js';
import { City } from '../modules/regions/city.entity.js';
import { Country } from '../modules/regions/country.entity.js';
import { State } from '../modules/regions/state.entity.js';
import { User } from '../modules/users/user.entity.js';
import { Developments1796100000000 } from './migrations/1796100000000-Developments.js';
import { InitSchema1795904468828 } from './migrations/1795904468828-InitSchema.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

export const migrations = [InitSchema1795904468828, Developments1796100000000];

export const entities = [
  User,
  Property,
  Development,
  DevelopmentUnitType,
  DevelopmentUnit,
  SavedProperty,
  Amenity,
  Country,
  State,
  City,
  Note,
  UserNotification,
  OtpChallenge,
  RevokedAccessToken,
  PropertyInquiry,
  PropertyInspection,
  PropertyOffer,
  PropertyRentalApplication,
  PropertyConversation,
  PropertyConversationMessage,
  PropertyMessageReaction,
];

function envValue(name: string, fallback: string) {
  const value = process.env[name];
  return value && value.length > 0 ? value : fallback;
}

const AppDataSource = new DataSource({
  type: 'postgres',
  host: envValue('POSTGRES_HOST', 'localhost'),
  port: Number(envValue('POSTGRES_PORT', '5432')),
  username: envValue('POSTGRES_USER', 'postgres'),
  password: envValue('POSTGRES_PASSWORD', 'postgres'),
  database: envValue('POSTGRES_DB', 'ripples'),
  ssl:
    process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
  entities,
  migrations,
  synchronize: false,
});

export default AppDataSource;
