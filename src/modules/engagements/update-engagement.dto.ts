import { IsIn } from 'class-validator';
import type { OfferStatus } from './offer.entity.js';
import type { InspectionStage } from './inspection.entity.js';
import type { RentalApplicationStatus } from './rental-application.entity.js';

export class UpdateOfferStatusDto {
  @IsIn(['accepted', 'declined'])
  status: Extract<OfferStatus, 'accepted' | 'declined'>;
}

export class UpdateInspectionStageDto {
  @IsIn(['booked', 'declined'])
  stage: Extract<InspectionStage, 'booked' | 'declined'>;
}

export class UpdateRentalApplicationStatusDto {
  @IsIn(['approved', 'declined'])
  status: Extract<RentalApplicationStatus, 'approved' | 'declined'>;
}
