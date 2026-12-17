import { BadRequestException, ConflictException } from "@nestjs/common";
import {
  ComplaintCategory as C,
  ComplaintStatus as S,
  TransactionStatus as T,
} from "../generated/prisma/client";
import {
  assertComplaintEligible,
  assertComplaintTransition,
  resolutionTransactionStatus,
} from "./complaint-policy";

describe("Complaint business policy", () => {
  const now = new Date("2030-01-02T12:00:00Z");
  const past = new Date("2030-01-01T12:00:00Z");
  const future = new Date("2030-01-03T12:00:00Z");
  it("requires a passed deadline for non-delivery", () => {
    expect(() =>
      assertComplaintEligible(T.PAYMENT_RECORDED, C.NON_DELIVERY, future, now),
    ).toThrow(BadRequestException);
    expect(() =>
      assertComplaintEligible(T.PAYMENT_RECORDED, C.NON_DELIVERY, now, now),
    ).toThrow(BadRequestException);
    expect(() =>
      assertComplaintEligible(T.PAYMENT_RECORDED, C.NON_DELIVERY, past, now),
    ).not.toThrow();
  });
  it.each([T.PENDING, T.CONFIRMED, T.CANCELLED, T.REJECTED, T.DISPUTED])(
    "rejects complaints for %s",
    (status) =>
      expect(() => assertComplaintEligible(status, C.OTHER, past, now)).toThrow(
        BadRequestException,
      ),
  );
  it("permits product complaints after delivery", () => {
    expect(() =>
      assertComplaintEligible(T.DELIVERED, C.DAMAGED_PRODUCT, future, now),
    ).not.toThrow();
    expect(() =>
      assertComplaintEligible(T.DELIVERED, C.WRONG_PRODUCT, future, now),
    ).not.toThrow();
    expect(() =>
      assertComplaintEligible(T.DELIVERED, C.NON_DELIVERY, past, now),
    ).toThrow(BadRequestException);
  });
  it.each([S.RESOLVED, S.REJECTED])("keeps %s final", (status) =>
    expect(() => assertComplaintTransition(status, S.UNDER_REVIEW)).toThrow(
      ConflictException,
    ),
  );
  it("restores the saved status when a complaint is rejected", () =>
    expect(resolutionTransactionStatus(T.DISPATCHED, S.REJECTED)).toBe(
      T.DISPATCHED,
    ));
  it("allows justified delivery on resolution", () =>
    expect(
      resolutionTransactionStatus(T.PAYMENT_RECORDED, S.RESOLVED, T.DELIVERED),
    ).toBe(T.DELIVERED));
  it("prevents arbitrary status restoration and changes during review", () => {
    expect(() =>
      resolutionTransactionStatus(T.DISPATCHED, S.REJECTED, T.PAYMENT_RECORDED),
    ).toThrow(BadRequestException);
    expect(() =>
      resolutionTransactionStatus(T.DISPATCHED, S.UNDER_REVIEW, T.DELIVERED),
    ).toThrow(BadRequestException);
  });
});
