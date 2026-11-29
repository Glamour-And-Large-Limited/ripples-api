import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MediaModule } from '../media/media.module.js';
import { Property } from '../properties/property.entity.js';
import { User } from '../users/user.entity.js';
import { Development } from './development.entity.js';
import { DevelopmentUnit } from './development-unit.entity.js';
import { DevelopmentUnitType } from './development-unit-type.entity.js';
import { DevelopmentsController } from './developments.controller.js';
import { DevelopmentsService } from './developments.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Development,
      DevelopmentUnitType,
      DevelopmentUnit,
      Property,
      User,
    ]),
    MediaModule,
  ],
  controllers: [DevelopmentsController],
  providers: [DevelopmentsService],
})
export class DevelopmentsModule {}
