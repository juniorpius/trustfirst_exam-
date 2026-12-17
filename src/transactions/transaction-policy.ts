import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { Prisma, Role, TransactionStatus } from "../generated/prisma/client";
import { AuthUser } from "../common/types";

export function transactionScope(user: AuthUser): Prisma.TransactionWhereInput {
  if (user.role === Role.ADMIN) return {};
  return user.role === Role.BUYER
    ? { buyerId: user.id }
    : { seller: { userId: user.id } };
}

export function assertStatusTransition(
  role: Role,
  from: TransactionStatus,
  to: TransactionStatus,
) {
  const allowed: Partial<
    Record<Role, Partial<Record<TransactionStatus, TransactionStatus[]>>>
  > = {
    BUYER: {
      CANCELLED: [TransactionStatus.PENDING, TransactionStatus.CONFIRMED],
      DELIVERED: [TransactionStatus.DISPATCHED],
    },
    SELLER: {
      CONFIRMED: [TransactionStatus.PENDING],
      REJECTED: [TransactionStatus.PENDING],
      DISPATCHED: [TransactionStatus.PAYMENT_RECORDED],
    },
  };
  const sources = allowed[role]?.[to];
  if (!sources)
    throw new ForbiddenException(
      "Your role cannot perform this transaction action.",
    );
  if (!sources.includes(from))
    throw new BadRequestException(
      `Cannot change transaction from ${from} to ${to}.`,
    );
}
