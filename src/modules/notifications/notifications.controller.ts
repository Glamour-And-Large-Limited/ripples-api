import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { UserResponse } from '../users/users.service.js';
import { NotificationsService } from './notifications.service.js';

@ApiBearerAuth('access-token')
@Controller('me/notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  async list(@CurrentUser() user: UserResponse) {
    const data = await this.notifications.list(user.id);
    return { message: 'Notifications fetched successfully', data };
  }

  @Post('read')
  @HttpCode(HttpStatus.OK)
  async markAllRead(@CurrentUser() user: UserResponse) {
    await this.notifications.markAllRead(user.id);
    return { message: 'Notifications marked as read', data: { read: true } };
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  async markRead(
    @CurrentUser() user: UserResponse,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const data = await this.notifications.markRead(user.id, id);
    return { message: 'Notification marked as read', data };
  }
}
