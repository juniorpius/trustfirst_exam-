import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { ComplaintCategory } from "../../generated/prisma/client";
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from "class-validator";
import { trim } from "../../common/normalization";

export class CreateComplaintDto {
  @ApiProperty({
    example: 1,
    minimum: 1,
    description:
      "Your own paid, dispatched or delivered transaction. One complaint per transaction.",
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  transactionId!: number;

  @ApiProperty({
    enum: ComplaintCategory,
    example: ComplaintCategory.PAYMENT_ISSUE,
    description:
      "NON_DELIVERY requires a passed delivery deadline. Delivered transactions accept WRONG_PRODUCT or DAMAGED_PRODUCT only.",
  })
  @IsEnum(ComplaintCategory)
  category!: ComplaintCategory;

  @ApiProperty({
    example: "The seller disputes the payment reference I recorded.",
    maxLength: 3000,
  })
  @trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  description!: string;

  @ApiPropertyOptional({
    example: "DEMO-MOMO-123456",
    maxLength: 500,
    description:
      "Fictional reference or description of evidence; no file upload or external payment verification.",
  })
  @ValidateIf((_o, value) => value !== undefined)
  @trim()
  @IsString()
  @MaxLength(500)
  evidenceReference?: string;
}
