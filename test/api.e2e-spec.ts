import { INestApplication } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { ThrottlerGuard } from "@nestjs/throttler";
import {
  ComplaintCategory,
  PrismaClient,
  Role,
  TransactionStatus,
  VerificationStatus,
} from "../src/generated/prisma/client";
import * as bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";
import { setupApplication } from "../src/setup";
import { seed } from "../prisma/seed";

describe("TrustFirst Lite real PostgreSQL API", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let buyerToken: string;
  let sellerToken: string;
  let outsiderToken: string;
  let otherSellerToken: string;
  let sellerId: number;
  let buyerId: number;
  let adminId: number;
  let socialId: number;
  const run = randomUUID().slice(0, 8);
  const password = "PrivateTestPassword123!";
  const createdUserIds = new Set<number>();
  const http = () => request(app.getHttpServer());
  const auth = (token: string) => `Bearer ${token}`;

  async function register(role: "BUYER" | "SELLER", label: string) {
    const email = `${label}-${run}@trustfirst.test`;
    const registered = await http()
      .post("/api/v1/auth/register")
      .send({ name: label, email, password, role })
      .expect(201);
    createdUserIds.add(registered.body.id);
    const login = await http()
      .post("/api/v1/auth/login")
      .send({ email, password })
      .expect(200);
    return {
      id: registered.body.id as number,
      token: login.body.accessToken as string,
    };
  }
  async function verify(
    status: VerificationStatus = VerificationStatus.VERIFIED,
  ) {
    await http()
      .patch(`/api/v1/sellers/${sellerId}/verify`)
      .set("Authorization", auth(adminToken))
      .send({ status, note: "Private fictional review note." })
      .expect(200);
  }
  async function createTransaction() {
    const res = await http()
      .post("/api/v1/transactions")
      .set("Authorization", auth(buyerToken))
      .send({
        sellerId,
        productName: "Fictional test phone",
        amount: "180000.25",
        deliveryLocation: "Kigali",
        deliveryDate: new Date(Date.now() + 86400000).toISOString(),
      })
      .expect(201);
    return res.body.id as number;
  }
  async function paidTransaction() {
    const id = await createTransaction();
    await http()
      .patch(`/api/v1/transactions/${id}/status`)
      .set("Authorization", auth(sellerToken))
      .send({ status: "CONFIRMED" })
      .expect(200);
    await http()
      .patch(`/api/v1/transactions/${id}/payment`)
      .set("Authorization", auth(buyerToken))
      .send({ paymentReference: "DEMO-REFERENCE" })
      .expect(200);
    return id;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    setupApplication(app);
    await app.init();
    prisma = app.get(PrismaService);
    const admin = await prisma.user.create({
      data: {
        name: "Test Admin",
        email: `admin-${run}@trustfirst.test`,
        password: await bcrypt.hash(password, 10),
        role: Role.ADMIN,
      },
    });
    adminId = admin.id;
    createdUserIds.add(admin.id);
    const login = await http()
      .post("/api/v1/auth/login")
      .send({ email: admin.email, password })
      .expect(200);
    adminToken = login.body.accessToken;
    const buyer = await register("BUYER", "buyer");
    buyerToken = buyer.token;
    buyerId = buyer.id;
    sellerToken = (await register("SELLER", "seller")).token;
    outsiderToken = (await register("BUYER", "outsider")).token;
    otherSellerToken = (await register("SELLER", "other-seller")).token;
    const seller = await http()
      .post("/api/v1/sellers")
      .set("Authorization", auth(sellerToken))
      .send({
        businessName: `Test Phones ${run}`,
        phone: "0780000000",
        location: "Kigali",
      })
      .expect(201);
    sellerId = seller.body.id;
    const social = await http()
      .post("/api/v1/social-accounts")
      .set("Authorization", auth(sellerToken))
      .send({
        platform: "INSTAGRAM",
        username: `@@TEST_${run}`,
        profileUrl: "https://www.instagram.com/fictional-test/",
      })
      .expect(201);
    socialId = social.body.id;
    await verify();
  });

  afterAll(async () => {
    if (prisma) {
      const ids = [...createdUserIds];
      await prisma.$transaction(async (tx) => {
        await tx.complaint.deleteMany({
          where: { transaction: { buyerId: { in: ids } } },
        });
        await tx.transaction.deleteMany({ where: { buyerId: { in: ids } } });
        await tx.socialAccount.deleteMany({
          where: { seller: { userId: { in: ids } } },
        });
        await tx.seller.deleteMany({ where: { userId: { in: ids } } });
        await tx.user.deleteMany({ where: { id: { in: ids } } });
      });
    }
    await app?.close();
  });

  it("serves Swagger and OpenAPI with all 26 implemented operations and bearer auth", async () => {
    await http().get("/api/docs").expect(200);
    const { body } = await http().get("/api/docs-json").expect(200);
    expect(body.info.title).toBe("TrustFirst Lite API");
    expect(body.components.securitySchemes.jwt.scheme).toBe("bearer");
    const operations = Object.values(body.paths).flatMap((path) =>
      Object.values(path as Record<string, object>),
    );
    expect(operations).toHaveLength(26);
    for (const operation of operations as {
      summary: string;
      description: string;
      responses: object;
    }[]) {
      expect(operation.summary).toBeTruthy();
      expect(operation.description).toMatch(/Roles:|Public;/);
      expect(Object.keys(operation.responses)).toContain("400");
    }
    expect(body.components.schemas.RegisterDto.properties.role.enum).toEqual([
      "BUYER",
      "SELLER",
    ]);
  });

  it("documents pagination as integer query fields for Swagger forms", async () => {
    const { body } = await http().get("/api/docs-json").expect(200);
    for (const endpoint of [
      "/api/v1/sellers",
      "/api/v1/sellers/admin/all",
      "/api/v1/transactions",
      "/api/v1/complaints",
    ]) {
      const parameters = body.paths[endpoint].get.parameters as {
        name: string;
        schema: Record<string, unknown>;
      }[];
      expect(
        parameters.find((parameter) => parameter.name === "page")?.schema,
      ).toEqual(
        expect.objectContaining({
          type: "integer",
          default: 1,
          minimum: 1,
          maximum: 1000000,
        }),
      );
      expect(
        parameters.find((parameter) => parameter.name === "limit")?.schema,
      ).toEqual(
        expect.objectContaining({
          type: "integer",
          default: 10,
          minimum: 1,
          maximum: 100,
        }),
      );
    }
  });

  it("reports health, sets security headers and restricts CORS", async () => {
    const res = await http()
      .get("/api/v1/health")
      .set("Origin", "http://localhost:3000")
      .expect(200);
    expect(res.body).toEqual({
      status: "ok",
      application: "up",
      database: "up",
    });
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["access-control-allow-origin"]).toBe(
      "http://localhost:3000",
    );
    const denied = await http()
      .get("/api/v1/health")
      .set("Origin", "https://untrusted.example")
      .expect(200);
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("normalizes email, hashes passwords and rejects duplicates without leaking hashes", async () => {
    const email = `  NORMALIZED-${run}@TRUSTFIRST.TEST  `;
    const res = await http()
      .post("/api/v1/auth/register")
      .send({ name: "  New Buyer ", email, password, role: "BUYER" })
      .expect(201);
    createdUserIds.add(res.body.id);
    expect(res.body).not.toHaveProperty("password");
    expect(res.body.email).toBe(email.trim().toLowerCase());
    const stored = await prisma.user.findUniqueOrThrow({
      where: { id: res.body.id },
    });
    expect(stored.password).not.toBe(password);
    expect(await bcrypt.compare(password, stored.password)).toBe(true);
    await http()
      .post("/api/v1/auth/register")
      .send({ name: "Buyer", email, password, role: "BUYER" })
      .expect(409);
    const login = await http()
      .post("/api/v1/auth/login")
      .send({ email, password })
      .expect(200);
    expect(login.body.user).not.toHaveProperty("password");
  });

  it("prevents administrator registration, mass assignment and invalid credentials", async () => {
    const body = {
      name: "Attacker",
      email: `attack-${run}@trustfirst.test`,
      password,
      role: "ADMIN",
    };
    await http().post("/api/v1/auth/register").send(body).expect(400);
    await http()
      .post("/api/v1/auth/register")
      .send({ ...body, role: "BUYER", id: 1 })
      .expect(400);
    await http()
      .post("/api/v1/auth/register")
      .send({ ...body, role: "BUYER", password: "short" })
      .expect(400);
    await http()
      .post("/api/v1/auth/register")
      .send({ ...body, role: "BUYER", password: "é".repeat(40) })
      .expect(400);
    await http()
      .post("/api/v1/auth/login")
      .send({
        email: `buyer-${run}@trustfirst.test`,
        password: "WrongPassword123!",
      })
      .expect(401);
  });

  it("requires valid, unexpired JWTs and reads the current role from the database", async () => {
    await http().get("/api/v1/auth/me").expect(401);
    await http()
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer invalid")
      .expect(401);
    const expired = await app
      .get(JwtService)
      .signAsync({ sub: buyerId }, { expiresIn: -1 });
    await http()
      .get("/api/v1/auth/me")
      .set("Authorization", auth(expired))
      .expect(401);
    const forgedRole = await app
      .get(JwtService)
      .signAsync({ sub: buyerId, role: "ADMIN" });
    await http()
      .get("/api/v1/sellers/admin/all")
      .set("Authorization", auth(forgedRole))
      .expect(403);
    const me = await http()
      .get("/api/v1/auth/me")
      .set("Authorization", auth(buyerToken))
      .expect(200);
    expect(me.body).not.toHaveProperty("password");
    await http()
      .get("/api/v1/sellers/me")
      .set("Authorization", auth(sellerToken))
      .expect(200);
  });

  it("restricts profile creation, enforces one profile, and hides private seller information", async () => {
    const profile = {
      businessName: "Demo",
      phone: "0780000000",
      location: "Kigali",
    };
    await http()
      .post("/api/v1/sellers")
      .set("Authorization", auth(buyerToken))
      .send(profile)
      .expect(403);
    await http()
      .post("/api/v1/sellers")
      .set("Authorization", auth(sellerToken))
      .send(profile)
      .expect(409);
    const { body } = await http()
      .get(`/api/v1/sellers/${sellerId}`)
      .expect(200);
    expect(body).not.toHaveProperty("verificationNote");
    expect(body).not.toHaveProperty("userId");
    expect(body).not.toHaveProperty("user");
    expect(body.verificationStatus).toBe("VERIFIED");
    const admin = await http()
      .get("/api/v1/sellers/admin/all?verificationStatus=VERIFIED")
      .set("Authorization", auth(adminToken))
      .expect(200);
    expect(JSON.stringify(admin.body)).not.toContain('"password"');
  });

  it("searches normalized social usernames, filters status/platform and paginates", async () => {
    const res = await http()
      .get(
        `/api/v1/sellers?search=@TEST_${run}&platform=INSTAGRAM&verificationStatus=VERIFIED&page=1&limit=1`,
      )
      .expect(200);
    expect(res.body.data[0].id).toBe(sellerId);
    expect(res.body.meta).toEqual({
      page: 1,
      limit: 1,
      total: 1,
      totalPages: 1,
    });
    await http().get("/api/v1/sellers?page=0&limit=101").expect(400);
    await http().get("/api/v1/sellers?verificationStatus=FAKE").expect(400);
    await http().get("/api/v1/sellers?unexpected=true").expect(400);
    await http().get("/api/v1/sellers/not-an-integer").expect(400);
    await http().get("/api/v1/sellers/-1").expect(400);
    await http().get("/api/v1/sellers/99999999999999999999").expect(400);
  });

  it("enforces social ownership, normalization, uniqueness and safe URL schemes", async () => {
    const list = await http()
      .get(`/api/v1/social-accounts/seller/${sellerId}`)
      .expect(200);
    expect(list.body[0].username).toBe(`test_${run}`);
    await http()
      .post("/api/v1/social-accounts")
      .set("Authorization", auth(sellerToken))
      .send({
        platform: "INSTAGRAM",
        username: `@TeSt_${run}`,
        profileUrl: "https://instagram.com/demo",
      })
      .expect(409);
    await http()
      .post("/api/v1/social-accounts")
      .set("Authorization", auth(sellerToken))
      .send({
        platform: "OTHER",
        username: "demo",
        profileUrl: "javascript:alert(1)",
      })
      .expect(400);
    await http()
      .post("/api/v1/social-accounts")
      .set("Authorization", auth(sellerToken))
      .send({
        platform: "OTHER",
        username: "demo",
        profileUrl: "https://example.com",
        sellerId,
      })
      .expect(400);
    await http()
      .patch(`/api/v1/social-accounts/${socialId}`)
      .set("Authorization", auth(otherSellerToken))
      .send({ username: "stolen" })
      .expect(404);
    await http()
      .delete(`/api/v1/social-accounts/${socialId}`)
      .set("Authorization", auth(otherSellerToken))
      .expect(404);
  });

  it("prevents seller self-verification and resets verification after material changes", async () => {
    await http()
      .patch(`/api/v1/sellers/${sellerId}/verify`)
      .set("Authorization", auth(sellerToken))
      .send({ status: "VERIFIED", note: "Self review" })
      .expect(403);
    await http()
      .patch(`/api/v1/sellers/${sellerId}`)
      .set("Authorization", auth(sellerToken))
      .send({ verificationStatus: "VERIFIED" })
      .expect(400);
    await http()
      .patch(`/api/v1/sellers/${sellerId}`)
      .set("Authorization", auth(sellerToken))
      .send({ location: null })
      .expect(400);
    await http()
      .patch(`/api/v1/sellers/${sellerId}`)
      .set("Authorization", auth(otherSellerToken))
      .send({ location: "Elsewhere" })
      .expect(404);
    const updated = await http()
      .patch(`/api/v1/sellers/${sellerId}`)
      .set("Authorization", auth(sellerToken))
      .send({ location: "Kigali, Rwanda" })
      .expect(200);
    expect(updated.body.verificationStatus).toBe("PENDING");
    expect(updated.body.verifiedAt).toBeNull();
    await http()
      .post("/api/v1/transactions")
      .set("Authorization", auth(buyerToken))
      .send({
        sellerId,
        productName: "Phone",
        amount: 100,
        deliveryLocation: "Kigali",
        deliveryDate: new Date(Date.now() + 86400000).toISOString(),
      })
      .expect(400);
    await verify();
    await http()
      .patch(`/api/v1/social-accounts/${socialId}`)
      .set("Authorization", auth(sellerToken))
      .send({ profileUrl: "https://www.instagram.com/fictional-updated/" })
      .expect(200);
    expect(
      (await http().get(`/api/v1/sellers/${sellerId}`)).body.verificationStatus,
    ).toBe("PENDING");
    await verify();
  });

  it("validates money, future dates and immutable transaction fields", async () => {
    const dto = {
      sellerId,
      productName: "Phone",
      amount: 100,
      deliveryLocation: "Kigali",
      deliveryDate: new Date(Date.now() + 86400000).toISOString(),
    };
    for (const amount of [0, -1, "1.001", "1000000000000", "NaN"])
      await http()
        .post("/api/v1/transactions")
        .set("Authorization", auth(buyerToken))
        .send({ ...dto, amount })
        .expect(400);
    await http()
      .post("/api/v1/transactions")
      .set("Authorization", auth(buyerToken))
      .send({ ...dto, deliveryDate: "2000-01-01T00:00:00Z" })
      .expect(400);
    await http()
      .post("/api/v1/transactions")
      .set("Authorization", auth(buyerToken))
      .send({ ...dto, buyerId: 1 })
      .expect(400);
    await http()
      .post("/api/v1/transactions")
      .set("Authorization", auth(sellerToken))
      .send(dto)
      .expect(403);
    const id = await createTransaction();
    await http()
      .patch(`/api/v1/transactions/${id}/status`)
      .set("Authorization", auth(buyerToken))
      .send({ status: "CANCELLED", amount: 1 })
      .expect(400);
    await http()
      .delete(`/api/v1/transactions/${id}`)
      .set("Authorization", auth(outsiderToken))
      .expect(404);
    await http()
      .delete(`/api/v1/transactions/${id}`)
      .set("Authorization", auth(buyerToken))
      .expect(204);
  });

  it("completes a purchase and protects participant records and payment references", async () => {
    const id = await createTransaction();
    await http()
      .get(`/api/v1/transactions/${id}`)
      .set("Authorization", auth(outsiderToken))
      .expect(404);
    await http()
      .get(`/api/v1/transactions/${id}`)
      .set("Authorization", auth(otherSellerToken))
      .expect(404);
    await http()
      .patch(`/api/v1/transactions/${id}/status`)
      .set("Authorization", auth(buyerToken))
      .send({ status: "CONFIRMED" })
      .expect(403);
    await http()
      .patch(`/api/v1/transactions/${id}/payment`)
      .set("Authorization", auth(buyerToken))
      .send({ paymentReference: "too-early" })
      .expect(400);
    await http()
      .patch(`/api/v1/transactions/${id}/status`)
      .set("Authorization", auth(sellerToken))
      .send({ status: "CONFIRMED" })
      .expect(200);
    await http()
      .patch(`/api/v1/transactions/${id}/status`)
      .set("Authorization", auth(sellerToken))
      .send({ status: "DISPATCHED" })
      .expect(400);
    await http()
      .patch(`/api/v1/transactions/${id}/payment`)
      .set("Authorization", auth(outsiderToken))
      .send({ paymentReference: "stolen" })
      .expect(404);
    await http()
      .patch(`/api/v1/transactions/${id}/payment`)
      .set("Authorization", auth(buyerToken))
      .send({ paymentReference: "DEMO-PAID" })
      .expect(200);
    await http()
      .patch(`/api/v1/transactions/${id}/payment`)
      .set("Authorization", auth(buyerToken))
      .send({ paymentReference: "overwritten" })
      .expect(400);
    await http()
      .patch(`/api/v1/transactions/${id}/status`)
      .set("Authorization", auth(buyerToken))
      .send({ status: "CANCELLED" })
      .expect(400);
    await http()
      .patch(`/api/v1/transactions/${id}/status`)
      .set("Authorization", auth(sellerToken))
      .send({ status: "DISPATCHED" })
      .expect(200);
    const delivered = await http()
      .patch(`/api/v1/transactions/${id}/status`)
      .set("Authorization", auth(buyerToken))
      .send({ status: "DELIVERED" })
      .expect(200);
    expect(delivered.body.amount).toBe("180000.25");
    const final = await http()
      .get(`/api/v1/transactions/${id}`)
      .set("Authorization", auth(adminToken))
      .expect(200);
    expect(final.body.status).toBe("DELIVERED");
    expect(final.body.paymentReference).toBe("DEMO-PAID");
    expect(JSON.stringify(final.body)).not.toContain('"password"');
    await http()
      .delete(`/api/v1/transactions/${id}`)
      .set("Authorization", auth(buyerToken))
      .expect(400);
    const outsiders = await http()
      .get("/api/v1/transactions")
      .set("Authorization", auth(outsiderToken))
      .expect(200);
    expect(outsiders.body.meta.total).toBe(0);
  });

  it("allows eligible buyer cancellation and seller rejection", async () => {
    const cancelled = await createTransaction();
    await http()
      .patch(`/api/v1/transactions/${cancelled}/status`)
      .set("Authorization", auth(buyerToken))
      .send({ status: "CANCELLED" })
      .expect(200);
    await http()
      .patch(`/api/v1/transactions/${cancelled}/status`)
      .set("Authorization", auth(sellerToken))
      .send({ status: "CONFIRMED" })
      .expect(400);
    const rejected = await createTransaction();
    await http()
      .patch(`/api/v1/transactions/${rejected}/status`)
      .set("Authorization", auth(sellerToken))
      .send({ status: "REJECTED" })
      .expect(200);
    const confirmed = await createTransaction();
    await http()
      .patch(`/api/v1/transactions/${confirmed}/status`)
      .set("Authorization", auth(sellerToken))
      .send({ status: "CONFIRMED" })
      .expect(200);
    await http()
      .patch(`/api/v1/transactions/${confirmed}/status`)
      .set("Authorization", auth(buyerToken))
      .send({ status: "CANCELLED" })
      .expect(200);
  });

  it("handles conflicting concurrent seller decisions without two successful updates", async () => {
    const id = await createTransaction();
    const responses = await Promise.all(
      ["CONFIRMED", "REJECTED"].map((status) =>
        http()
          .patch(`/api/v1/transactions/${id}/status`)
          .set("Authorization", auth(sellerToken))
          .send({ status }),
      ),
    );
    expect(responses.filter((res) => res.status === 200)).toHaveLength(1);
    expect([400, 409]).toContain(
      responses.find((res) => res.status !== 200)?.status,
    );
  });

  it("prevents premature non-delivery, unauthorized and unpaid complaints", async () => {
    const unpaid = await createTransaction();
    const dto = {
      transactionId: unpaid,
      category: "NON_DELIVERY",
      description: "Fictional complaint",
    };
    await http()
      .post("/api/v1/complaints")
      .set("Authorization", auth(buyerToken))
      .send(dto)
      .expect(400);
    const paid = await paidTransaction();
    await http()
      .post("/api/v1/complaints")
      .set("Authorization", auth(buyerToken))
      .send({ ...dto, transactionId: paid })
      .expect(400);
    await http()
      .post("/api/v1/complaints")
      .set("Authorization", auth(outsiderToken))
      .send({ ...dto, transactionId: paid })
      .expect(404);
    await http()
      .post("/api/v1/complaints")
      .set("Authorization", auth(sellerToken))
      .send({ ...dto, transactionId: paid })
      .expect(403);
  });

  it("creates one complaint atomically, preserves privacy and records a final administrator decision", async () => {
    const transactionId = await paidTransaction();
    const dto = {
      transactionId,
      category: "PAYMENT_ISSUE",
      description: "Fictional disputed payment reference",
      evidenceReference: "DEMO-PAID",
    };
    const concurrent = await Promise.all(
      [1, 2].map(() =>
        http()
          .post("/api/v1/complaints")
          .set("Authorization", auth(buyerToken))
          .send(dto),
      ),
    );
    expect(concurrent.map((res) => res.status).sort()).toEqual([201, 409]);
    const complaint = concurrent.find((res) => res.status === 201)!.body;
    expect(
      (
        await prisma.transaction.findUniqueOrThrow({
          where: { id: transactionId },
        })
      ).status,
    ).toBe("DISPUTED");
    expect(
      (await prisma.seller.findUniqueOrThrow({ where: { id: sellerId } }))
        .verificationStatus,
    ).toBe("VERIFIED");
    await http().get(`/api/v1/complaints/${complaint.id}`).expect(401);
    await http()
      .get(`/api/v1/complaints/${complaint.id}`)
      .set("Authorization", auth(outsiderToken))
      .expect(404);
    await http()
      .get(`/api/v1/complaints/${complaint.id}`)
      .set("Authorization", auth(sellerToken))
      .expect(200);
    await http()
      .patch(`/api/v1/complaints/${complaint.id}/resolve`)
      .set("Authorization", auth(sellerToken))
      .send({ status: "RESOLVED", adminResponse: "Unauthorized" })
      .expect(403);
    await http()
      .patch(`/api/v1/complaints/${complaint.id}/resolve`)
      .set("Authorization", auth(adminToken))
      .send({ status: "RESOLVED" })
      .expect(400);
    await http()
      .patch(`/api/v1/complaints/${complaint.id}/resolve`)
      .set("Authorization", auth(adminToken))
      .send({
        status: "UNDER_REVIEW",
        adminResponse: "Fictional investigation.",
      })
      .expect(200);
    const resolved = await http()
      .patch(`/api/v1/complaints/${complaint.id}/resolve`)
      .set("Authorization", auth(adminToken))
      .send({
        status: "RESOLVED",
        adminResponse: "Both parties confirmed delivery.",
        transactionStatus: "DELIVERED",
      })
      .expect(200);
    expect(resolved.body.reviewedById).toBe(adminId);
    expect(resolved.body.resolvedAt).toBeTruthy();
    expect(resolved.body.transaction.status).toBe("DELIVERED");
    await http()
      .patch(`/api/v1/complaints/${complaint.id}/resolve`)
      .set("Authorization", auth(adminToken))
      .send({ status: "REJECTED", adminResponse: "Overwrite attempt" })
      .expect(409);
  });

  it("allows overdue non-delivery and restores the exact pre-dispute status on rejection", async () => {
    const transactionId = await paidTransaction();
    // A fixture advances the agreed deadline; no client endpoint can edit terms.
    await prisma.transaction.update({
      where: { id: transactionId },
      data: { deliveryDate: new Date(Date.now() - 60000) },
    });
    const complaint = await http()
      .post("/api/v1/complaints")
      .set("Authorization", auth(buyerToken))
      .send({
        transactionId,
        category: ComplaintCategory.NON_DELIVERY,
        description: "Fictional overdue purchase.",
      })
      .expect(201);
    const final = await http()
      .patch(`/api/v1/complaints/${complaint.body.id}/resolve`)
      .set("Authorization", auth(adminToken))
      .send({
        status: "REJECTED",
        adminResponse: "Fictional evidence did not support this complaint.",
      })
      .expect(200);
    expect(final.body.transaction.status).toBe("PAYMENT_RECORDED");
  });

  it("permits a product complaint after delivery, but prevents a false non-delivery claim", async () => {
    const id = await paidTransaction();
    await http()
      .patch(`/api/v1/transactions/${id}/status`)
      .set("Authorization", auth(sellerToken))
      .send({ status: "DISPATCHED" })
      .expect(200);
    await http()
      .patch(`/api/v1/transactions/${id}/status`)
      .set("Authorization", auth(buyerToken))
      .send({ status: "DELIVERED" })
      .expect(200);
    await http()
      .post("/api/v1/complaints")
      .set("Authorization", auth(buyerToken))
      .send({
        transactionId: id,
        category: "NON_DELIVERY",
        description: "Wrong category.",
      })
      .expect(400);
    await http()
      .post("/api/v1/complaints")
      .set("Authorization", auth(buyerToken))
      .send({
        transactionId: id,
        category: "DAMAGED_PRODUCT",
        description: "Fictional damage to product.",
      })
      .expect(201);
  });

  it("preserves history and suspension when a seller edits their profile", async () => {
    await verify(VerificationStatus.SUSPENDED);
    const edited = await http()
      .patch(`/api/v1/sellers/${sellerId}`)
      .set("Authorization", auth(sellerToken))
      .send({ description: "Fictional updated description." })
      .expect(200);
    expect(edited.body.verificationStatus).toBe("SUSPENDED");
    const list = await http()
      .get("/api/v1/transactions")
      .set("Authorization", auth(sellerToken))
      .expect(200);
    expect(list.body.meta.total).toBeGreaterThan(0);
    await http()
      .delete(`/api/v1/sellers/${sellerId}`)
      .set("Authorization", auth(sellerToken))
      .expect(409);
    await verify();
  });

  it("removes unused profiles and their own accounts without touching transaction history", async () => {
    const created = await http()
      .post("/api/v1/sellers")
      .set("Authorization", auth(otherSellerToken))
      .send({
        businessName: "Unused test seller",
        phone: "0780000000",
        location: "Kigali",
      })
      .expect(201);
    const account = await http()
      .post("/api/v1/social-accounts")
      .set("Authorization", auth(otherSellerToken))
      .send({
        platform: "OTHER",
        username: `unused_${run}`,
        profileUrl: "https://example.com/fictional",
      })
      .expect(201);
    await http()
      .patch(`/api/v1/social-accounts/${account.body.id}`)
      .set("Authorization", auth(otherSellerToken))
      .send({ username: `updated_${run}` })
      .expect(200);
    await http()
      .delete(`/api/v1/social-accounts/${account.body.id}`)
      .set("Authorization", auth(otherSellerToken))
      .expect(204);
    await http()
      .delete(`/api/v1/sellers/${created.body.id}`)
      .set("Authorization", auth(otherSellerToken))
      .expect(204);
    await http().get(`/api/v1/sellers/${created.body.id}`).expect(404);
  });

  it("enforces positive amounts and restrictive relations at database level", async () => {
    await expect(
      prisma.transaction.create({
        data: {
          buyerId,
          sellerId,
          productName: "Invalid",
          amount: 0,
          deliveryLocation: "Kigali",
          deliveryDate: new Date(),
        },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.seller.delete({ where: { id: sellerId } }),
    ).rejects.toThrow();
  });

  it("seeds idempotently without changing existing passwords, roles or verification", async () => {
    const emails = [
      `seed-admin-${run}@trustfirst.test`,
      "pius@trustfirst.test",
      "kevine@trustfirst.test",
    ];
    const before = await prisma.user.findMany({
      where: { email: { in: emails } },
      select: { id: true },
    });
    const existingIds = new Set(before.map((user) => user.id));
    const env = {
      ...process.env,
      ADMIN_EMAIL: emails[0],
      ADMIN_PASSWORD: password,
      DEMO_SELLER_PASSWORD: password,
      DEMO_BUYER_PASSWORD: password,
      SEED_DEMO: "true",
    };
    try {
      await seed(prisma as PrismaClient, env);
      const first = await prisma.user.findMany({
        where: { email: { in: emails } },
        orderBy: { id: "asc" },
      });
      await seed(prisma as PrismaClient, {
        ...env,
        ADMIN_PASSWORD: "DifferentPrivatePassword123!",
      });
      const second = await prisma.user.findMany({
        where: { email: { in: emails } },
        orderBy: { id: "asc" },
      });
      expect(second).toEqual(first);
      const demoSeller = await prisma.seller.findFirstOrThrow({
        where: { user: { email: "pius@trustfirst.test" } },
        include: { socialAccounts: true },
      });
      expect(demoSeller.socialAccounts).toHaveLength(2);
      await expect(
        seed(prisma, { ...env, NODE_ENV: "production" }),
      ).rejects.toThrow("SEED_DEMO must be false");
    } finally {
      const after = await prisma.user.findMany({
        where: { email: { in: emails } },
      });
      after
        .filter((user) => !existingIds.has(user.id))
        .forEach((user) => createdUserIds.add(user.id));
    }
  });
});

describe("Authentication throttling", () => {
  let app: INestApplication;
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    setupApplication(app);
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
  });
  it("returns 429 after the configured per-IP authentication limit", async () => {
    for (let count = 0; count < 4; count++)
      await request(app.getHttpServer())
        .post("/api/v1/auth/login")
        .send({})
        .expect(400);
    await request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({})
      .expect(429);
  });
});
