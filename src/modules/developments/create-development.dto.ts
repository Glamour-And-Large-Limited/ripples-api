import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import type { ListingPurpose } from '../properties/property.entity.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class DevelopmentDocumentDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  key: string;
}

export class CreateDevelopmentUnitTypeDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  clientId: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  propertyType: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  quantity: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  bedrooms: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  bathrooms: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  floorArea: number;

  @Transform(trim)
  @IsString()
  @MaxLength(80)
  furnishing: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  condition: string;

  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  features: string;

  @IsIn(['sale', 'rent'])
  purpose: ListingPurpose;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000_000_000)
  defaultPrice: number;

  @IsObject()
  listingValues: Record<string, string>;

  @IsArray()
  @ArrayMaxSize(24)
  @IsString({ each: true })
  images: string[];
}

export class CreateDevelopmentUnitDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  clientId: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  unitTypeClientId: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  identifier: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000_000_000)
  price: number;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  availability: string;

  @Transform(trim)
  @IsString()
  @MaxLength(120)
  completionStatus: string;

  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  differences: string;
}

export class CreateDevelopmentDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  developmentType: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  status: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(80)
  expectedCompletion?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5000)
  totalUnits: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(500)
  buildingCount?: number;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  developerName: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  country: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  state: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  city: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  streetAddress?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(160)
  estateName?: string;

  @IsArray()
  @ArrayMaxSize(24)
  @IsString({ each: true })
  images: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(24)
  @ValidateNested({ each: true })
  @Type(() => DevelopmentDocumentDto)
  documents?: DevelopmentDocumentDto[];

  @IsArray()
  @ArrayMaxSize(40)
  @IsString({ each: true })
  amenities: string[];

  @IsObject()
  ownership: Record<string, string>;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => CreateDevelopmentUnitTypeDto)
  unitTypes: CreateDevelopmentUnitTypeDto[];

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => CreateDevelopmentUnitDto)
  units: CreateDevelopmentUnitDto[];
}
