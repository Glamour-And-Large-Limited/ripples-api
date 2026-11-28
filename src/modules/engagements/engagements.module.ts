import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MediaModule } from '../media/media.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { Property } from '../properties/property.entity.js';
import { User } from '../users/user.entity.js';
import { EngagementsController } from './engagements.controller.js';
import { EngagementsService } from './engagements.service.js';
import { PropertyConversation } from './conversation.entity.js';
import { PropertyConversationMessage } from './conversation-message.entity.js';
import { PropertyMessageReaction } from './message-reaction.entity.js';
import { PropertyInquiry } from './inquiry.entity.js';
import { PropertyInspection } from './inspection.entity.js';
import { PropertyOffer } from './offer.entity.js';
import { PropertyRentalApplication } from './rental-application.entity.js';

@Module({
  imports: [
    MediaModule,
    NotificationsModule,
    TypeOrmModule.forFeature([
      PropertyInquiry,
      PropertyConversation,
      PropertyConversationMessage,
      PropertyMessageReaction,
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
