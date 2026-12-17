import { ApiProperty, PartialType } from "@nestjs/swagger";
import { SocialPlatform } from "../../generated/prisma/client";
import { Transform } from "class-transformer";
import { IsEnum, IsString, IsUrl, Matches, MaxLength } from "class-validator";
import { normalizeUsername, trim } from "../../common/normalization";

export class CreateSocialAccountDto {
  @ApiProperty({ enum: SocialPlatform, example: SocialPlatform.INSTAGRAM })
  @IsEnum(SocialPlatform)
  platform!: SocialPlatform;

  @ApiProperty({
    example: "pius_phones_rw",
    description:
      "Trimmed, lowercased, and leading @ characters removed. Globally unique per platform.",
    maxLength: 100,
  })
  @Transform(({ value }) =>
    typeof value === "string" ? normalizeUsername(value) : value,
  )
  @IsString()
  @MaxLength(100)
  @Matches(/^[a-z0-9][a-z0-9._+\-]*$/, {
    message:
      "username must contain letters, digits, dots, underscores, + or hyphens and start with a letter or digit.",
  })
  username!: string;

  @ApiProperty({
    example: "https://www.instagram.com/pius_phones_rw/",
    maxLength: 500,
    description:
      "Seller-declared HTTP(S) profile URL; this API does not verify external ownership.",
  })
  @trim()
  @IsString()
  @MaxLength(500)
  @IsUrl({
    protocols: ["http", "https"],
    require_protocol: true,
    require_valid_protocol: true,
    disallow_auth: true,
  })
  profileUrl!: string;
}
export class UpdateSocialAccountDto extends PartialType(
  CreateSocialAccountDto,
  { skipNullProperties: false },
) {}
