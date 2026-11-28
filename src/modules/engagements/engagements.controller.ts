import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { CreateConversationMessageDto } from './create-conversation-message.dto.js';
import { CreateMessageReactionDto } from './create-message-reaction.dto.js';
import { CreateInquiryDto } from './create-inquiry.dto.js';
import { CreateInspectionDto } from './create-inspection.dto.js';
import { CreateOfferDto } from './create-offer.dto.js';
import { CreateRentalApplicationDto } from './create-rental-application.dto.js';
import { EngagementsService } from './engagements.service.js';
import {
  UpdateInspectionStageDto,
  UpdateOfferStatusDto,
  UpdateRentalApplicationStatusDto,
} from './update-engagement.dto.js';
import type { UserResponse } from '../users/users.service.js';

@ApiBearerAuth('access-token')
@Controller('me')
export class EngagementsController {
  constructor(private readonly engagements: EngagementsService) {}

  @Get('inbox')
  async inbox(@CurrentUser() user: UserResponse) {
    const data = await this.engagements.inbox(user.id);
    return { message: 'Inbox fetched successfully', data };
  }

  @Get('conversations')
  async conversations(@CurrentUser() user: UserResponse) {
    const data = await this.engagements.conversationsFor(user.id);
    return { message: 'Conversations fetched successfully', data };
  }

  @Post('conversations/:id/read')
  @HttpCode(HttpStatus.OK)
  async readConversation(
    @CurrentUser() user: UserResponse,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.engagements.markConversationRead(user.id, id);
    return { message: 'Conversation marked as read', data: { id } };
  }

  @Post('conversations/:id/messages')
  @HttpCode(HttpStatus.CREATED)
  async createConversationMessage(
    @CurrentUser() user: UserResponse,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: CreateConversationMessageDto,
  ) {
    const data = await this.engagements.addConversationMessage(
      user.id,
      id,
      input.body,
      input.replyToMessageId,
    );
    return { message: 'Message sent successfully', data };
  }

  @Post('conversations/:id/messages/:messageId/reactions')
  async reactToMessage(
    @CurrentUser() user: UserResponse,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Body() input: CreateMessageReactionDto,
  ) {
    const data = await this.engagements.setMessageReaction(
      user.id,
      id,
      messageId,
      input.emoji,
    );
    return { message: 'Reaction saved', data };
  }

  @Patch('offers/:id')
  async updateOffer(
    @CurrentUser() user: UserResponse,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateOfferStatusDto,
  ) {
    const data = await this.engagements.updateOfferStatus(
      user.id,
      id,
      input.status,
    );
    return { message: 'Offer updated successfully', data };
  }

  @Patch('inspections/:id')
  async updateInspection(
    @CurrentUser() user: UserResponse,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateInspectionStageDto,
  ) {
    const data = await this.engagements.updateInspectionStage(
      user.id,
      id,
      input.stage,
    );
    return { message: 'Inspection updated successfully', data };
  }

  @Patch('rental-applications/:id')
  async updateRentalApplication(
    @CurrentUser() user: UserResponse,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateRentalApplicationStatusDto,
  ) {
    const data = await this.engagements.updateRentalApplicationStatus(
      user.id,
      id,
      input.status,
    );
    return { message: 'Rental application updated successfully', data };
  }

  @Get('engagements')
  async summary(@CurrentUser() user: UserResponse) {
    const data = await this.engagements.summary(user.id);
    return { message: 'Engagements fetched successfully', data };
  }

  @Post('inquiries')
  @HttpCode(HttpStatus.CREATED)
  async createInquiry(
    @CurrentUser() user: UserResponse,
    @Body() input: CreateInquiryDto,
  ) {
    const data = await this.engagements.createInquiry(user.id, input);
    return { message: 'Inquiry sent successfully', data };
  }

  @Get('inquiries')
  async listInquiries(@CurrentUser() user: UserResponse) {
    const data = await this.engagements.listInquiries(user.id);
    return { message: 'Inquiries fetched successfully', data };
  }

  @Post('inspections')
  @HttpCode(HttpStatus.CREATED)
  async createInspection(
    @CurrentUser() user: UserResponse,
    @Body() input: CreateInspectionDto,
  ) {
    const data = await this.engagements.upsertInspection(user.id, input);
    return { message: 'Inspection requested successfully', data };
  }

  @Get('inspections')
  async listInspections(@CurrentUser() user: UserResponse) {
    const data = await this.engagements.listInspections(user.id);
    return { message: 'Inspections fetched successfully', data };
  }

  @Post('offers')
  @HttpCode(HttpStatus.CREATED)
  async createOffer(
    @CurrentUser() user: UserResponse,
    @Body() input: CreateOfferDto,
  ) {
    const data = await this.engagements.upsertOffer(user.id, input);
    return { message: 'Offer submitted successfully', data };
  }

  @Get('offers')
  async listOffers(@CurrentUser() user: UserResponse) {
    const data = await this.engagements.listOffers(user.id);
    return { message: 'Offers fetched successfully', data };
  }

  @Post('rental-applications')
  @HttpCode(HttpStatus.CREATED)
  async createRentalApplication(
    @CurrentUser() user: UserResponse,
    @Body() input: CreateRentalApplicationDto,
  ) {
    const data = await this.engagements.upsertRentalApplication(user.id, input);
    return { message: 'Rental application submitted successfully', data };
  }

  @Get('rental-applications')
  async listRentalApplications(@CurrentUser() user: UserResponse) {
    const data = await this.engagements.listRentalApplications(user.id);
    return { message: 'Rental applications fetched successfully', data };
  }
}
