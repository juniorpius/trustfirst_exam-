import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  SocialPlatform,
  VerificationStatus,
} from "../../generated/prisma/client";
import { IsEnum, IsString, MaxLength, ValidateIf } from "class-validator";
import { PaginationDto } from "../../common/dto/pagination.dto";
import { trim } from "../../common/normalization";

export class SearchSellersDto extends PaginationDto {
  @ApiPropertyOptional({
    example: "Pius",
    description:
      "Case-insensitive business name or normalized social username search.",
    maxLength: 150,
  })
  @ValidateIf((_o, value) => value !== undefined)
  @trim()
  @IsString()
  @MaxLength(150)
  search?: string;

  @ApiPropertyOptional({
    enum: SocialPlatform,
    example: SocialPlatform.INSTAGRAM,
  })
  @ValidateIf((_o, value) => value !== undefined)
  @IsEnum(SocialPlatform)
  platform?: SocialPlatform;

  @ApiPropertyOptional({
    enum: VerificationStatus,
    example: VerificationStatus.VERIFIED,
  })
  @ValidateIf((_o, value) => value !== undefined)
  @IsEnum(VerificationStatus)
  verificationStatus?: VerificationStatus;
}
