import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from "class-validator";
import { trim } from "../../common/normalization";

export class CreateSellerDto {
  @ApiProperty({ example: "Pius Phones", maxLength: 150 })
  @trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  businessName!: string;

  @ApiPropertyOptional({
    example: "We sell smartphones and accessories.",
    maxLength: 2000,
  })
  @ValidateIf((_o, value) => value !== undefined)
  @trim()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({
    example: "0780000000",
    description: "Business contact: 7–15 digits, optionally starting with +.",
  })
  @trim()
  @IsString()
  @Matches(/^\+?[0-9]{7,15}$/, {
    message: "phone must contain 7–15 digits and may start with +.",
  })
  phone!: string;

  @ApiProperty({ example: "Kigali", maxLength: 200 })
  @trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  location!: string;
}

export class UpdateSellerDto extends PartialType(CreateSellerDto, {
  skipNullProperties: false,
}) {}
