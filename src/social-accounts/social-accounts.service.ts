import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { reviewReset } from "../sellers/sellers.service";
import {
  CreateSocialAccountDto,
  UpdateSocialAccountDto,
} from "./dto/create-social-account.dto";

@Injectable()
export class SocialAccountsService {
  constructor(private readonly prisma: PrismaService) {}
  create(userId: number, dto: CreateSocialAccountDto) {
    return this.prisma.atomic(async (tx) => {
      const seller = await tx.seller.findUnique({ where: { userId } });
      if (!seller)
        throw new NotFoundException("Create your seller profile first.");
      const account = await tx.socialAccount.create({
        data: { ...dto, sellerId: seller.id },
      });
      await tx.seller.update({
        where: { id: seller.id },
        data: reviewReset(seller.verificationStatus),
      });
      return account;
    });
  }
  async list(sellerId: number) {
    if (
      !(await this.prisma.seller.findUnique({
        where: { id: sellerId },
        select: { id: true },
      }))
    )
      throw new NotFoundException("Seller not found.");
    return this.prisma.socialAccount.findMany({
      where: { sellerId },
      orderBy: { id: "asc" },
    });
  }
  update(id: number, userId: number, dto: UpdateSocialAccountDto) {
    if (!Object.keys(dto).length)
      throw new BadRequestException(
        "Provide at least one social account field.",
      );
    return this.prisma.atomic(async (tx) => {
      const account = await tx.socialAccount.findFirst({
        where: { id, seller: { userId } },
        include: { seller: true },
      });
      if (!account) throw new NotFoundException("Social account not found.");
      const changed = (
        Object.keys(dto) as (keyof UpdateSocialAccountDto)[]
      ).some((key) => dto[key] !== account[key]);
      const result = await tx.socialAccount.update({
        where: { id },
        data: dto,
      });
      if (changed)
        await tx.seller.update({
          where: { id: account.sellerId },
          data: reviewReset(account.seller.verificationStatus),
        });
      return result;
    });
  }
  async remove(id: number, userId: number) {
    await this.prisma.atomic(async (tx) => {
      const account = await tx.socialAccount.findFirst({
        where: { id, seller: { userId } },
        include: { seller: true },
      });
      if (!account) throw new NotFoundException("Social account not found.");
      await tx.socialAccount.delete({ where: { id } });
      await tx.seller.update({
        where: { id: account.sellerId },
        data: reviewReset(account.seller.verificationStatus),
      });
    });
  }
}
