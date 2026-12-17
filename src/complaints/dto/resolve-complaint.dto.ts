import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ComplaintStatus,
  TransactionStatus,
} from "../../generated/prisma/client";
import {
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from "class-validator";
import { trim } from "../../common/normalization";

export class ResolveComplaintDto {
  @ApiProperty({
    enum: [
      ComplaintStatus.UNDER_REVIEW,
      ComplaintStatus.RESOLVED,
      ComplaintStatus.REJECTED,
    ],
    example: ComplaintStatus.UNDER_REVIEW,
  })
  @IsIn([
    ComplaintStatus.UNDER_REVIEW,
    ComplaintStatus.RESOLVED,
    ComplaintStatus.REJECTED,
  ])
  status!: ComplaintStatus;

  @ApiProperty({
    example: "The complaint is being investigated.",
    maxLength: 3000,
    description:
      "Required for every review or final decision. Visible only to participants and administrators.",
  })
  @trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  adminResponse!: string;

  @ApiPropertyOptional({
    enum: [
      TransactionStatus.PAYMENT_RECORDED,
      TransactionStatus.DISPATCHED,
      TransactionStatus.DELIVERED,
    ],
    example: TransactionStatus.DELIVERED,
    description:
      "Final decisions only. Defaults to the pre-dispute status. RESOLVED may also record DELIVERED when justified by the response; REJECTED must restore the pre-dispute status. Omit for UNDER_REVIEW.",
  })
  @ValidateIf((_o, value) => value !== undefined)
  @IsIn([
    TransactionStatus.PAYMENT_RECORDED,
    TransactionStatus.DISPATCHED,
    TransactionStatus.DELIVERED,
  ])
  transactionStatus?: TransactionStatus;
}
