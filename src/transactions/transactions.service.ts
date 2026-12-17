import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  Prisma,
  TransactionStatus,
  VerificationStatus,
} from "../generated/prisma/client";
import { PaginationDto, paginated } from "../common/dto/pagination.dto";
import { AuthUser } from "../common/types";
import { PrismaService } from "../prisma/prisma.service";
import { safeUserSelect } from "../users/users.service";
import { CreateTransactionDto } from "./dto/create-transaction.dto";
import { RecordPaymentDto } from "./dto/update-status.dto";
import { assertStatusTransition, transactionScope } from "./transaction-policy";

const participantInclude = {
  buyer: { select: safeUserSelect },
  seller: {
    select: {
      id: true,
      businessName: true,
      phone: true,
      verificationStatus: true,
    },
  },
  complaint: { select: { id: true, status: true } },
} satisfies Prisma.TransactionInclude;

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}
  create(buyerId: number, dto: CreateTransactionDto) {
    return this.prisma.atomic(async (tx) => {
      const deliveryDate = new Date(dto.deliveryDate);
      if (deliveryDate.getTime() <= Date.now())
        throw new BadRequestException("deliveryDate must be in the future.");
      const seller = await tx.seller.findUnique({
        where: { id: dto.sellerId },
      });
      if (!seller) throw new NotFoundException("Seller not found.");
      if (seller.verificationStatus !== VerificationStatus.VERIFIED)
        throw new BadRequestException(
          "New transactions require a VERIFIED seller.",
        );
      return tx.transaction.create({
        data: {
          ...dto,
          buyerId,
          amount: new Prisma.Decimal(dto.amount),
          deliveryDate,
        },
      });
    });
  }
  async list(user: AuthUser, query: PaginationDto) {
    const where = transactionScope(user);
    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.transaction.findMany({
          where,
          include: participantInclude,
          orderBy: { id: "desc" },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
        this.prisma.transaction.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return paginated(data, total, query);
  }
  async findOne(id: number, user: AuthUser) {
    const transaction = await this.prisma.transaction.findFirst({
      where: { id, ...transactionScope(user) },
      include: participantInclude,
    });
    if (!transaction) throw new NotFoundException("Transaction not found.");
    return transaction;
  }
  changeStatus(id: number, user: AuthUser, status: TransactionStatus) {
    return this.prisma.atomic(async (tx) => {
      const transaction = await tx.transaction.findFirst({
        where: { id, ...transactionScope(user) },
      });
      if (!transaction) throw new NotFoundException("Transaction not found.");
      assertStatusTransition(user.role, transaction.status, status);
      const changed = await tx.transaction.updateMany({
        where: { id, status: transaction.status },
        data: { status },
      });
      if (changed.count !== 1)
        throw new ConflictException(
          "Transaction changed. Refresh and try again.",
        );
      return tx.transaction.findUniqueOrThrow({ where: { id } });
    });
  }
  recordPayment(id: number, buyerId: number, dto: RecordPaymentDto) {
    return this.prisma.atomic(async (tx) => {
      const transaction = await tx.transaction.findFirst({
        where: { id, buyerId },
      });
      if (!transaction) throw new NotFoundException("Transaction not found.");
      if (transaction.status !== TransactionStatus.CONFIRMED)
        throw new BadRequestException(
          "Payment can only be recorded after seller confirmation, once.",
        );
      const changed = await tx.transaction.updateMany({
        where: { id, buyerId, status: TransactionStatus.CONFIRMED },
        data: {
          paymentReference: dto.paymentReference,
          status: TransactionStatus.PAYMENT_RECORDED,
        },
      });
      if (changed.count !== 1)
        throw new ConflictException(
          "Transaction changed. Refresh and try again.",
        );
      return tx.transaction.findUniqueOrThrow({ where: { id } });
    });
  }
  async remove(id: number, buyerId: number) {
    await this.prisma.atomic(async (tx) => {
      const transaction = await tx.transaction.findFirst({
        where: { id, buyerId },
        include: { complaint: { select: { id: true } } },
      });
      if (!transaction) throw new NotFoundException("Transaction not found.");
      if (
        transaction.status !== TransactionStatus.PENDING ||
        transaction.complaint
      )
        throw new BadRequestException(
          "Only your PENDING transaction without a complaint can be deleted.",
        );
      const deleted = await tx.transaction.deleteMany({
        where: {
          id,
          buyerId,
          status: TransactionStatus.PENDING,
          complaint: { is: null },
        },
      });
      if (deleted.count !== 1)
        throw new ConflictException(
          "Transaction changed. Refresh and try again.",
        );
    });
  }
}
