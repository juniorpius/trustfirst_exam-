import { PositiveIdPipe } from "../common/pipes/positive-id.pipe";
import {
  Body,
  Controller,
  Get,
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
import { PaginationDto } from "../common/dto/pagination.dto";
import { complaintExample, pageExample } from "../common/examples";
import { AuthUser } from "../common/types";
import { ComplaintsService } from "./complaints.service";
import { CreateComplaintDto } from "./dto/create-complaint.dto";
import { ResolveComplaintDto } from "./dto/resolve-complaint.dto";

@ApiTags("Complaints")
@Controller("complaints")
export class ComplaintsController {
  constructor(private readonly complaints: ComplaintsService) {}
  @Post()
  @ApiEndpoint({
    summary: "Submit a private transaction complaint",
    description:
      "Owning buyer only. One complaint per transaction. Eligible purchases become DISPUTED atomically. NON_DELIVERY requires a passed deadline; delivered purchases allow WRONG_PRODUCT/DAMAGED_PRODUCT. A complaint does not establish fraud and does not automatically suspend a seller.",
    roles: [Role.BUYER],
    status: 201,
    example: complaintExample,
  })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateComplaintDto) {
    return this.complaints.create(user.id, dto);
  }

  @Get()
  @ApiEndpoint({
    summary: "List private complaints you may access",
    description:
      "Buyers see complaints on their purchases, sellers see complaints involving their business, and administrators see all complaints.",
    example: pageExample(complaintExample),
  })
  list(@CurrentUser() user: AuthUser, @Query() query: PaginationDto) {
    return this.complaints.list(user, query);
  }

  @Get(":id")
  @ApiId()
  @ApiEndpoint({
    summary: "View a private complaint and its outcome",
    description:
      "Related buyer, seller or administrator only. Unrelated users receive 404. Includes administrator response, reviewer and resolution time.",
    example: complaintExample,
  })
  findOne(
    @Param("id", ParseIntPipe, PositiveIdPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.complaints.findOne(id, user);
  }

  @Patch(":id/resolve")
  @ApiId()
  @ApiEndpoint({
    summary: "Review or finalize a complaint",
    description:
      "ADMIN only. PENDING → UNDER_REVIEW/RESOLVED/REJECTED; UNDER_REVIEW → RESOLVED/REJECTED. A response is required. Final decisions restore the pre-dispute transaction status by default; a justified RESOLVED decision may record DELIVERED. Final decisions cannot be overwritten.",
    roles: [Role.ADMIN],
    example: {
      ...complaintExample,
      status: "RESOLVED",
      adminResponse: "Both parties confirmed delivery.",
      reviewedById: 1,
      resolvedAt: "2026-12-17T10:00:00.000Z",
    },
  })
  resolve(
    @Param("id", ParseIntPipe, PositiveIdPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: ResolveComplaintDto,
  ) {
    return this.complaints.resolve(id, user.id, dto);
  }
}
