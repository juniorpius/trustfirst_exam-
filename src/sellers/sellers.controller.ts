import { PositiveIdPipe } from "../common/pipes/positive-id.pipe";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Role } from "../generated/prisma/client";
import {
  ApiEndpoint,
  ApiId,
} from "../common/decorators/api-endpoint.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { pageExample, sellerExample, userExample } from "../common/examples";
import { AuthUser } from "../common/types";
import { CreateSellerDto, UpdateSellerDto } from "./dto/create-seller.dto";
import { SearchSellersDto } from "./dto/search-sellers.dto";
import { VerifySellerDto } from "./dto/verify-seller.dto";
import { SellersService } from "./sellers.service";

@ApiTags("Sellers")
@Controller("sellers")
export class SellersController {
  constructor(private readonly sellers: SellersService) {}

  @Post()
  @ApiEndpoint({
    summary: "Create your business profile",
    description:
      "One profile per seller user. Verification starts at PENDING; userId is derived from the JWT.",
    roles: [Role.SELLER],
    status: 201,
    example: {
      ...sellerExample,
      userId: 1,
      verificationStatus: "PENDING",
      verificationNote: null,
      verifiedAt: null,
    },
  })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateSellerDto) {
    return this.sellers.create(user.id, dto);
  }

  @Get()
  @ApiEndpoint({
    summary: "Search public sellers",
    description:
      "Search by business name or social username and filter by platform/status. Business contact information is public; user email and review notes are private. Verification records a manual review and does not guarantee seller honesty.",
    public: true,
    example: pageExample(sellerExample),
  })
  search(@Query() query: SearchSellersDto) {
    return this.sellers.search(query);
  }

  @Get("me")
  @ApiEndpoint({
    summary: "View your private seller profile",
    description:
      "Includes your verification note and declared social accounts.",
    roles: [Role.SELLER],
    example: {
      ...sellerExample,
      userId: 1,
      verificationNote: "Demonstration seller information reviewed.",
    },
  })
  mine(@CurrentUser() user: AuthUser) {
    return this.sellers.mine(user.id);
  }

  @Get("admin/all")
  @ApiEndpoint({
    summary: "Review all seller profiles",
    description:
      "Includes safe user information and private verification notes. Filter verificationStatus=PENDING to review new or changed seller profiles.",
    roles: [Role.ADMIN],
    example: pageExample({
      ...sellerExample,
      userId: 1,
      verificationNote: "Reviewed by administrator.",
      user: userExample,
    }),
  })
  all(@Query() query: SearchSellersDto) {
    return this.sellers.search(query, true);
  }

  @Get(":id")
  @ApiId()
  @ApiEndpoint({
    summary: "View a public seller profile",
    description:
      "Returns business details, current verification status and seller-declared social accounts. External account ownership is not independently verified.",
    public: true,
    example: sellerExample,
  })
  findOne(@Param("id", ParseIntPipe, PositiveIdPipe) id: number) {
    return this.sellers.findPublic(id);
  }

  @Patch(":id")
  @ApiId()
  @ApiEndpoint({
    summary: "Update your business profile",
    description:
      "Owner only. Changed business fields reset VERIFIED or REJECTED profiles to PENDING. A suspended profile remains suspended. Verification fields cannot be supplied.",
    roles: [Role.SELLER],
    example: {
      ...sellerExample,
      verificationStatus: "PENDING",
      verifiedAt: null,
    },
  })
  update(
    @Param("id", ParseIntPipe, PositiveIdPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateSellerDto,
  ) {
    return this.sellers.update(id, user.id, dto);
  }

  @Delete(":id")
  @ApiId()
  @HttpCode(204)
  @ApiEndpoint({
    summary: "Delete your unused business profile",
    description:
      "Owner only. Explicitly removes declared social accounts. Any existing transaction prevents profile deletion to preserve history.",
    roles: [Role.SELLER],
    status: 204,
  })
  remove(
    @Param("id", ParseIntPipe, PositiveIdPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.sellers.remove(id, user.id);
  }

  @Patch(":id/verify")
  @ApiId()
  @ApiEndpoint({
    summary: "Approve, reject or suspend a seller",
    description:
      "Administrator manual review. A private note is required for every decision. Suspension prevents new purchases while preserving existing history.",
    roles: [Role.ADMIN],
    example: {
      ...sellerExample,
      userId: 1,
      verificationNote: "Demonstration seller information reviewed.",
    },
  })
  verify(
    @Param("id", ParseIntPipe, PositiveIdPipe) id: number,
    @Body() dto: VerifySellerDto,
  ) {
    return this.sellers.verify(id, dto);
  }
}
