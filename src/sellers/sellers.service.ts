import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, VerificationStatus } from "../generated/prisma/client";
import { paginated } from "../common/dto/pagination.dto";
import { normalizeUsername } from "../common/normalization";
import { PrismaService } from "../prisma/prisma.service";
import { safeUserSelect } from "../users/users.service";
import { CreateSellerDto, UpdateSellerDto } from "./dto/create-seller.dto";
import { SearchSellersDto } from "./dto/search-sellers.dto";
import { VerifySellerDto } from "./dto/verify-seller.dto";

export const publicSellerSelect = {
  id: true,
  businessName: true,
  description: true,
  phone: true,
  location: true,
  verificationStatus: true,
  verifiedAt: true,
  createdAt: true,
  updatedAt: true,
  socialAccounts: {
    orderBy: { id: "asc" },
    select: {
      id: true,
      sellerId: true,
      platform: true,
      username: true,
      profileUrl: true,
      createdAt: true,
      updatedAt: true,
    },
  },
} satisfies Prisma.SellerSelect;

// Suspended sellers must remain suspended until an administrator acts.
export const reviewReset = (
  status: VerificationStatus,
): Prisma.SellerUpdateInput =>
  status === VerificationStatus.VERIFIED ||
  status === VerificationStatus.REJECTED
    ? {
        verificationStatus: VerificationStatus.PENDING,
        verificationNote: null,
        verifiedAt: null,
      }
    : {};

@Injectable()
export class SellersService {
  constructor(private readonly prisma: PrismaService) {}
  create(userId: number, dto: CreateSellerDto) {
    return this.prisma.seller.create({ data: { ...dto, userId } });
  }
  private where(query: SearchSellersDto): Prisma.SellerWhereInput {
    return {
      verificationStatus: query.verificationStatus,
      ...(query.platform
        ? { socialAccounts: { some: { platform: query.platform } } }
        : {}),
      ...(query.search
        ? {
            OR: [
              { businessName: { contains: query.search, mode: "insensitive" } },
              {
                socialAccounts: {
                  some: {
                    username: {
                      contains: normalizeUsername(query.search),
                      mode: "insensitive",
                    },
                    ...(query.platform ? { platform: query.platform } : {}),
                  },
                },
              },
            ],
          }
        : {}),
    };
  }
  async search(query: SearchSellersDto, admin = false) {
    const where = this.where(query);
    const select: Prisma.SellerSelect = admin
      ? {
          ...publicSellerSelect,
          userId: true,
          verificationNote: true,
          user: { select: safeUserSelect },
        }
      : publicSellerSelect;
    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.seller.findMany({
          where,
          select,
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          orderBy: { id: "asc" },
        }),
        this.prisma.seller.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return paginated(data, total, query);
  }
  async findPublic(id: number) {
    const seller = await this.prisma.seller.findUnique({
      where: { id },
      select: publicSellerSelect,
    });
    if (!seller) throw new NotFoundException("Seller not found.");
    return seller;
  }
  async mine(userId: number) {
    const seller = await this.prisma.seller.findUnique({
      where: { userId },
      include: { socialAccounts: true },
    });
    if (!seller)
      throw new NotFoundException("Create your seller profile first.");
    return seller;
  }
  async update(id: number, userId: number, dto: UpdateSellerDto) {
    if (!Object.keys(dto).length)
      throw new BadRequestException(
        "Provide at least one business field to update.",
      );
    return this.prisma.atomic(async (tx) => {
      const seller = await tx.seller.findFirst({ where: { id, userId } });
      if (!seller) throw new NotFoundException("Seller not found.");
      const changed = (Object.keys(dto) as (keyof UpdateSellerDto)[]).some(
        (key) => dto[key] !== seller[key],
      );
      return tx.seller.update({
        where: { id },
        data: {
          ...dto,
          ...(changed ? reviewReset(seller.verificationStatus) : {}),
        },
      });
    });
  }
  async remove(id: number, userId: number) {
    await this.prisma.atomic(async (tx) => {
      const seller = await tx.seller.findFirst({ where: { id, userId } });
      if (!seller) throw new NotFoundException("Seller not found.");
      if (await tx.transaction.count({ where: { sellerId: id } }))
        throw new ConflictException(
          "Seller profiles with transaction history cannot be deleted.",
        );
      await tx.socialAccount.deleteMany({ where: { sellerId: id } });
      await tx.seller.delete({ where: { id } });
    });
  }
  verify(id: number, dto: VerifySellerDto) {
    return this.prisma.atomic(async (tx) => {
      const seller = await tx.seller.findUnique({ where: { id } });
      if (!seller) throw new NotFoundException("Seller not found.");
      if (seller.verificationStatus === dto.status)
        throw new ConflictException(
          "Seller already has this verification status.",
        );
      return tx.seller.update({
        where: { id },
        data: {
          verificationStatus: dto.status,
          verificationNote: dto.note,
          verifiedAt:
            dto.status === VerificationStatus.VERIFIED ? new Date() : null,
        },
      });
    });
  }
}
