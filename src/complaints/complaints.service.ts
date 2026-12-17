import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  ComplaintStatus,
  Prisma,
  TransactionStatus,
} from "../generated/prisma/client";
import { PaginationDto, paginated } from "../common/dto/pagination.dto";
import { AuthUser } from "../common/types";
import { PrismaService } from "../prisma/prisma.service";
import { transactionScope } from "../transactions/transaction-policy";
import { safeUserSelect } from "../users/users.service";
import {
  assertComplaintEligible,
  assertComplaintTransition,
  resolutionTransactionStatus,
} from "./complaint-policy";
import { CreateComplaintDto } from "./dto/create-complaint.dto";
import { ResolveComplaintDto } from "./dto/resolve-complaint.dto";

const complaintInclude = {
  transaction: {
    include: {
      buyer: { select: safeUserSelect },
      seller: { select: { id: true, businessName: true, userId: true } },
    },
  },
  reviewedBy: { select: { id: true, name: true, role: true } },
} satisfies Prisma.ComplaintInclude;

@Injectable()
export class ComplaintsService {
  constructor(private readonly prisma: PrismaService) {}
  create(buyerId: number, dto: CreateComplaintDto) {
    return this.prisma.atomic(async (tx) => {
      const transaction = await tx.transaction.findFirst({
        where: { id: dto.transactionId, buyerId },
        include: { complaint: { select: { id: true } } },
      });
      if (!transaction) throw new NotFoundException("Transaction not found.");
      if (transaction.complaint)
        throw new ConflictException(
          "A complaint already exists for this transaction.",
        );
      assertComplaintEligible(
        transaction.status,
        dto.category,
        transaction.deliveryDate,
      );
      const changed = await tx.transaction.updateMany({
        where: { id: transaction.id, buyerId, status: transaction.status },
        data: { status: TransactionStatus.DISPUTED },
      });
      if (changed.count !== 1)
        throw new ConflictException(
          "Transaction changed. Refresh and try again.",
        );
      return tx.complaint.create({
        data: { ...dto, previousTransactionStatus: transaction.status },
      });
    });
  }
  async list(user: AuthUser, query: PaginationDto) {
    const where: Prisma.ComplaintWhereInput = {
      transaction: transactionScope(user),
    };
    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.complaint.findMany({
          where,
          include: complaintInclude,
          orderBy: { id: "desc" },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
        this.prisma.complaint.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return paginated(data, total, query);
  }
  async findOne(id: number, user: AuthUser) {
    const complaint = await this.prisma.complaint.findFirst({
      where: { id, transaction: transactionScope(user) },
      include: complaintInclude,
    });
    if (!complaint) throw new NotFoundException("Complaint not found.");
    return complaint;
  }
  resolve(id: number, adminId: number, dto: ResolveComplaintDto) {
    return this.prisma.atomic(async (tx) => {
      const complaint = await tx.complaint.findUnique({ where: { id } });
      if (!complaint) throw new NotFoundException("Complaint not found.");
      assertComplaintTransition(complaint.status, dto.status);
      const target = resolutionTransactionStatus(
        complaint.previousTransactionStatus,
        dto.status,
        dto.transactionStatus,
      );
      if (target !== undefined) {
        const changed = await tx.transaction.updateMany({
          where: {
            id: complaint.transactionId,
            status: TransactionStatus.DISPUTED,
          },
          data: { status: target },
        });
        if (changed.count !== 1)
          throw new ConflictException(
            "The disputed transaction changed; refresh before resolving.",
          );
      }
      const changed = await tx.complaint.updateMany({
        where: { id, status: complaint.status },
        data: {
          status: dto.status,
          adminResponse: dto.adminResponse,
          reviewedById: adminId,
          resolvedAt:
            dto.status === ComplaintStatus.UNDER_REVIEW ? null : new Date(),
        },
      });
      if (changed.count !== 1)
        throw new ConflictException(
          "Complaint changed. Refresh and try again.",
        );
      return tx.complaint.findUniqueOrThrow({
        where: { id },
        include: complaintInclude,
      });
    });
  }
}
