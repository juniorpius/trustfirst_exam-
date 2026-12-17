import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { Role, TransactionStatus as T } from "../generated/prisma/client";
import { assertStatusTransition } from "./transaction-policy";

describe("Transaction lifecycle permissions", () => {
  it.each([
    [Role.SELLER, T.PENDING, T.CONFIRMED],
    [Role.SELLER, T.PENDING, T.REJECTED],
    [Role.SELLER, T.PAYMENT_RECORDED, T.DISPATCHED],
    [Role.BUYER, T.DISPATCHED, T.DELIVERED],
    [Role.BUYER, T.PENDING, T.CANCELLED],
    [Role.BUYER, T.CONFIRMED, T.CANCELLED],
  ])("allows %s: %s → %s", (role, from, to) =>
    expect(() => assertStatusTransition(role, from, to)).not.toThrow(),
  );

  it.each([
    T.PAYMENT_RECORDED,
    T.DISPATCHED,
    T.DELIVERED,
    T.DISPUTED,
    T.REJECTED,
    T.CANCELLED,
  ])("rejects buyer cancellation after %s", (from) =>
    expect(() => assertStatusTransition(Role.BUYER, from, T.CANCELLED)).toThrow(
      BadRequestException,
    ),
  );

  it.each([Role.BUYER, Role.ADMIN])(
    "prevents %s from seller confirmation",
    (role) =>
      expect(() =>
        assertStatusTransition(role, T.PENDING, T.CONFIRMED),
      ).toThrow(ForbiddenException),
  );
  it("prevents dispatch before recorded payment", () =>
    expect(() =>
      assertStatusTransition(Role.SELLER, T.CONFIRMED, T.DISPATCHED),
    ).toThrow(BadRequestException));
});
