import { IsIn } from 'class-validator';
import { MESSAGE_REACTIONS } from './message-reaction.entity.js';

export class CreateMessageReactionDto {
  @IsIn(MESSAGE_REACTIONS)
  emoji: (typeof MESSAGE_REACTIONS)[number];
}
