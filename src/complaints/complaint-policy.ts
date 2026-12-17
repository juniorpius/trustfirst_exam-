import { BadRequestException, ConflictException } from "@nestjs/common";
import {
  ComplaintCategory,
  ComplaintStatus,
  TransactionStatus,
} from "../generated/prisma/client";

export function assertComplaintEligible(
  status: TransactionStatus,
  category: ComplaintCategory,
  deliveryDate: Date,
  now = new Date(),
) {
  if (
    !(
      [
        TransactionStatus.PAYMENT_RECORDED,
        TransactionStatus.DISPATCHED,
        TransactionStatus.DELIVERED,
      ] as TransactionStatus[]
    ).includes(status)
  )
    throw new BadRequestException(
      "Complaints require a PAYMENT_RECORDED, DISPATCHED or DELIVERED transaction.",
    );
  if (
    status === TransactionStatus.DELIVERED &&
    !(
      [
        ComplaintCategory.WRONG_PRODUCT,
        ComplaintCategory.DAMAGED_PRODUCT,
      ] as ComplaintCategory[]
    ).includes(category)
  )
    throw new BadRequestException(
      "Delivered purchases accept WRONG_PRODUCT or DAMAGED_PRODUCT complaints only.",
    );
  if (
    category === ComplaintCategory.NON_DELIVERY &&
    deliveryDate.getTime() >= now.getTime()
  )
    throw new BadRequestException(
      "A NON_DELIVERY complaint requires the agreed delivery deadline to have passed.",
    );
}

export function assertComplaintTransition(
  from: ComplaintStatus,
  to: ComplaintStatus,
) {
  if (from === ComplaintStatus.RESOLVED || from === ComplaintStatus.REJECTED)
    throw new ConflictException("Finalized complaints cannot be overwritten.");
  if (to === ComplaintStatus.PENDING || from === to)
    throw new ConflictException("Invalid complaint status transition.");
}

export function resolutionTransactionStatus(
  previous: TransactionStatus,
  decision: ComplaintStatus,
  requested?: TransactionStatus,
) {
  if (decision === ComplaintStatus.UNDER_REVIEW) {
    if (requested !== undefined)
      throw new BadRequestException(
        "Do not change transaction status while a complaint is under review.",
      );
    return undefined;
  }
  const target = requested ?? previous;
  if (
    target !== previous &&
    !(
      decision === ComplaintStatus.RESOLVED &&
      target === TransactionStatus.DELIVERED
    )
  )
    throw new BadRequestException(
      "Restore the pre-dispute status, or record DELIVERED for a justified RESOLVED complaint.",
    );
  return target;
}
