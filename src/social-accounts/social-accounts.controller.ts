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
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Role } from "../generated/prisma/client";
import {
  ApiEndpoint,
  ApiId,
} from "../common/decorators/api-endpoint.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { socialExample } from "../common/examples";
import { AuthUser } from "../common/types";
import {
  CreateSocialAccountDto,
  UpdateSocialAccountDto,
} from "./dto/create-social-account.dto";
import { SocialAccountsService } from "./social-accounts.service";

@ApiTags("Social Accounts")
@Controller("social-accounts")
export class SocialAccountsController {
  constructor(private readonly accounts: SocialAccountsService) {}
  @Post()
  @ApiEndpoint({
    summary: "Declare a social selling account",
    description:
      "sellerId comes from your JWT. Adding an account triggers another review for previously verified/rejected sellers. Accounts are seller-declared.",
    roles: [Role.SELLER],
    status: 201,
    example: socialExample,
  })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateSocialAccountDto) {
    return this.accounts.create(user.id, dto);
  }

  @Get("seller/:sellerId")
  @ApiId("sellerId")
  @ApiEndpoint({
    summary: "List a seller’s declared social accounts",
    description:
      "Public list. Registration does not establish independent verification of external account ownership.",
    public: true,
    example: [socialExample],
  })
  list(@Param("sellerId", ParseIntPipe, PositiveIdPipe) sellerId: number) {
    return this.accounts.list(sellerId);
  }

  @Patch(":id")
  @ApiId()
  @ApiEndpoint({
    summary: "Update your social account",
    description:
      "Owner only. A material change triggers another review. Suspended sellers stay suspended.",
    roles: [Role.SELLER],
    example: socialExample,
  })
  update(
    @Param("id", ParseIntPipe, PositiveIdPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateSocialAccountDto,
  ) {
    return this.accounts.update(id, user.id, dto);
  }

  @Delete(":id")
  @ApiId()
  @HttpCode(204)
  @ApiEndpoint({
    summary: "Remove your declared social account",
    description:
      "Owner only. Removing reviewed account information also triggers another review. Existing transactions remain accessible.",
    roles: [Role.SELLER],
    status: 204,
  })
  remove(
    @Param("id", ParseIntPipe, PositiveIdPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.accounts.remove(id, user.id);
  }
}
