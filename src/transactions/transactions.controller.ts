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
import { PaginationDto } from "../common/dto/pagination.dto";
import { pageExample, transactionExample } from "../common/examples";
import { AuthUser } from "../common/types";
import { CreateTransactionDto } from "./dto/create-transaction.dto";
import {
  RecordPaymentDto,
  UpdateTransactionStatusDto,
} from "./dto/update-status.dto";
import { TransactionsService } from "./transactions.service";

@ApiTags("Transactions")
@Controller("transactions")
export class TransactionsController {
  constructor(private readonly transactions: TransactionsService) {}
  @Post()
  @ApiEndpoint({
    summary: "Create a purchase record",
    description:
      "Buyer only; seller must currently be VERIFIED. buyerId comes from the JWT. Delivery must be in the future. Product, amount, buyer and seller cannot be edited later.",
    roles: [Role.BUYER],
    status: 201,
    example: transactionExample,
  })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTransactionDto) {
    return this.transactions.create(user.id, dto);
  }

  @Get()
  @ApiEndpoint({
    summary: "List transactions you may access",
    description:
      "Buyers see their purchases; sellers see their business transactions; administrators see all transactions. Existing history remains available after seller suspension.",
    example: pageExample(transactionExample),
  })
  list(@CurrentUser() user: AuthUser, @Query() query: PaginationDto) {
    return this.transactions.list(user, query);
  }

  @Get(":id")
  @ApiId()
  @ApiEndpoint({
    summary: "View a private transaction",
    description:
      "Participant or administrator only. Unrelated users receive 404 to prevent disclosure of private records.",
    example: transactionExample,
  })
  findOne(
    @Param("id", ParseIntPipe, PositiveIdPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.transactions.findOne(id, user);
  }

  @Patch(":id/status")
  @ApiId()
  @ApiEndpoint({
    summary: "Perform an authorized transaction action",
    description:
      "Seller: PENDING → CONFIRMED/REJECTED, PAYMENT_RECORDED → DISPATCHED. Buyer: PENDING/CONFIRMED → CANCELLED, DISPATCHED → DELIVERED. You must own or participate in this transaction. Direct DISPUTED/PAYMENT_RECORDED changes are forbidden.",
    roles: [Role.BUYER, Role.SELLER],
    example: { ...transactionExample, status: "CONFIRMED" },
  })
  status(
    @Param("id", ParseIntPipe, PositiveIdPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateTransactionStatusDto,
  ) {
    return this.transactions.changeStatus(id, user, dto.status);
  }

  @Patch(":id/payment")
  @ApiId()
  @ApiEndpoint({
    summary: "Record a payment reference",
    description:
      "Owning buyer only, after CONFIRMED. Sets PAYMENT_RECORDED atomically. References are user-declared and do not independently confirm a payment.",
    roles: [Role.BUYER],
    example: {
      ...transactionExample,
      status: "PAYMENT_RECORDED",
      paymentReference: "DEMO-MOMO-123456",
    },
  })
  payment(
    @Param("id", ParseIntPipe, PositiveIdPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: RecordPaymentDto,
  ) {
    return this.transactions.recordPayment(id, user.id, dto);
  }

  @Delete(":id")
  @ApiId()
  @HttpCode(204)
  @ApiEndpoint({
    summary: "Delete your pending purchase record",
    description:
      "Owning buyer only. Only PENDING records without a complaint may be deleted. No other transaction history can be deleted.",
    roles: [Role.BUYER],
    status: 204,
  })
  remove(
    @Param("id", ParseIntPipe, PositiveIdPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.transactions.remove(id, user.id);
  }
}
