import { ApiProperty } from "@nestjs/swagger";
import { TransactionStatus } from "../../generated/prisma/client";
import { IsIn, IsNotEmpty, IsString, MaxLength } from "class-validator";
import { trim } from "../../common/normalization";

export class UpdateTransactionStatusDto {
  @ApiProperty({
    enum: [
      TransactionStatus.CONFIRMED,
      TransactionStatus.REJECTED,
      TransactionStatus.DISPATCHED,
      TransactionStatus.DELIVERED,
      TransactionStatus.CANCELLED,
    ],
    example: TransactionStatus.CONFIRMED,
    description:
      "Seller: CONFIRMED, REJECTED, DISPATCHED. Buyer: DELIVERED, CANCELLED. Payment and disputes use their own endpoints.",
  })
  @IsIn([
    TransactionStatus.CONFIRMED,
    TransactionStatus.REJECTED,
    TransactionStatus.DISPATCHED,
    TransactionStatus.DELIVERED,
    TransactionStatus.CANCELLED,
  ])
  status!: TransactionStatus;
}
export class RecordPaymentDto {
  @ApiProperty({
    example: "DEMO-MOMO-123456",
    maxLength: 150,
    description:
      "User-declared evidence; the API does not independently confirm payment.",
  })
  @trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  paymentReference!: string;
}
