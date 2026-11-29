import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { Public } from '../../utils/decorators/public.decorator.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { UserResponse } from '../users/users.service.js';
import { CreateDevelopmentDto } from './create-development.dto.js';
import { DevelopmentsService } from './developments.service.js';

@Controller()
export class DevelopmentsController {
  constructor(private readonly developments: DevelopmentsService) {}

  @Public()
  @Get('developments/:slug')
  async findBySlug(@Param('slug') slug: string) {
    const data = await this.developments.findBySlug(slug);
    return { message: 'Development fetched successfully', data };
  }

  @ApiBearerAuth('access-token')
  @Post('developments')
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: UserResponse,
    @Body() input: CreateDevelopmentDto,
  ) {
    const data = await this.developments.create(user.id, input);
    return { message: 'Development submitted successfully', data };
  }
}
