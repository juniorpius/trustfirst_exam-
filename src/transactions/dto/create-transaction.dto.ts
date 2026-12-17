import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from "class-validator";
import { trim } from "../../common/normalization";

export class CreateTransactionDto {
  @ApiProperty({
    example: 1,
    description: "ID of a currently VERIFIED seller.",
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  sellerId!: number;

  @ApiProperty({ example: "Samsung Galaxy A54", maxLength: 150 })
  @trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  productName!: string;

  @ApiPropertyOptional({
    example: "128GB smartphone in good condition",
    maxLength: 2000,
  })
  @ValidateIf((_o, value) => value !== undefined)
  @trim()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({
    oneOf: [
      { type: "string", example: "180000.00" },
      { type: "number", example: 180000 },
    ],
    description:
      "Positive amount, up to 12 integer digits and 2 decimal places. Prefer a decimal string. Stored as PostgreSQL DECIMAL(14,2); returned as a string.",
  })
  @Transform(({ value }) =>
    typeof value === "number" && Number.isFinite(value) ? String(value) : value,
  )
  @IsString()
  @Matches(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/, {
    message:
      "amount must be a positive decimal with at most 12 integer digits and 2 decimal places.",
  })
  @Matches(/[1-9]/, { message: "amount must be greater than zero." })
  amount!: string;

  @ApiPropertyOptional({
    example: "RWF",
    default: "RWF",
    description:
      "Three uppercase currency letters. No conversion or payment processing is performed.",
  })
  @ValidateIf((_o, value) => value !== undefined)
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @ApiProperty({ example: "Kigali", maxLength: 200 })
  @trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  deliveryLocation!: string;

  @ApiProperty({
    example: new Date(Date.now() + 7 * 86400000).toISOString(),
    format: "date-time",
    description:
      "Future ISO 8601 timestamp with timezone, e.g. ending in Z. Choose a future value at testing time.",
  })
  @IsDateString({ strict: true })
  @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/, {
    message: "deliveryDate must include a time and timezone.",
  })
  deliveryDate!: string;
}
