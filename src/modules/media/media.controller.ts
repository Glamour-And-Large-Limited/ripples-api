import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { Public } from '../../utils/decorators/public.decorator.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { UserResponse } from '../users/users.service.js';
import { CreateUploadDto } from './create-upload.dto.js';
import { MediaService } from './media.service.js';

@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @ApiBearerAuth('access-token')
  @Post('uploads')
  @HttpCode(HttpStatus.CREATED)
  async createUpload(
    @CurrentUser() user: UserResponse,
    @Body() input: CreateUploadDto,
  ) {
    const data = await this.media.createUpload(user.id, input);
    return { message: 'Upload URL created', data };
  }

  @Public()
  @Get('reads')
  async reads(@Query('key') key?: string | string[]) {
    const keys = (Array.isArray(key) ? key : key ? [key] : []).slice(0, 40);
    const data = await this.media.readableUrls(keys);
    return { message: 'Media URLs created', data };
  }
}
