import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PropertyConversationMessage } from '../engagements/conversation-message.entity.js';
import { PropertyConversation } from '../engagements/conversation.entity.js';
import { PropertyInquiry } from '../engagements/inquiry.entity.js';
import { PropertyInspection } from '../engagements/inspection.entity.js';
import { SavedProperty } from '../properties/saved-property.entity.js';
import { Property } from '../properties/property.entity.js';
import { User } from '../users/user.entity.js';
import { UserNotification } from './notification.entity.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserNotification,
      Property,
      PropertyInquiry,
      PropertyInspection,
      PropertyConversation,
      PropertyConversationMessage,
      SavedProperty,
      User,
    ]),
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
