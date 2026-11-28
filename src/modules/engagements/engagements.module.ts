import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Property } from '../properties/property.entity.js';
import { User } from '../users/user.entity.js';
import { EngagementsController } from './engagements.controller.js';
import { EngagementsService } from './engagements.service.js';
import { PropertyInquiry } from './inquiry.entity.js';
import { PropertyInspection } from './inspection.entity.js';
import { PropertyOffer } from './offer.entity.js';
import { PropertyRentalApplication } from './rental-application.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PropertyInquiry,
      PropertyInspection,
      PropertyOffer,
      PropertyRentalApplication,
      Property,
      User,
    ]),
  ],
  controllers: [EngagementsController],
  providers: [EngagementsService],
  exports: [EngagementsService],
})
export class EngagementsModule {}
