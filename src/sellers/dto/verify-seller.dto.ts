import { ApiProperty } from "@nestjs/swagger";
import { VerificationStatus } from "../../generated/prisma/client";
import { IsIn, IsNotEmpty, IsString, MaxLength } from "class-validator";
import { trim } from "../../common/normalization";

export class VerifySellerDto {
  @ApiProperty({
    enum: [
      VerificationStatus.VERIFIED,
      VerificationStatus.REJECTED,
      VerificationStatus.SUSPENDED,
    ],
    example: VerificationStatus.VERIFIED,
  })
  @IsIn([
    VerificationStatus.VERIFIED,
    VerificationStatus.REJECTED,
    VerificationStatus.SUSPENDED,
  ])
  status!: VerificationStatus;

  @ApiProperty({
    example: "Demonstration seller information reviewed.",
    description: "Private review note; never included in public search.",
    maxLength: 2000,
  })
  @trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  note!: string;
}
