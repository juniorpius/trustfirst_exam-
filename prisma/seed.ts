import "dotenv/config";
import {
  Prisma,
  PrismaClient,
  Role,
  SocialPlatform,
  VerificationStatus,
} from "../src/generated/prisma/client";
import { isEmail } from "class-validator";
import * as bcrypt from "bcrypt";
import { createDatabaseAdapter } from "../src/prisma/adapter";

function passwordFrom(env: NodeJS.ProcessEnv, key: string) {
  const password = env[key] ?? "";
  if (
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72 ||
    /replace|change.?me/i.test(password)
  )
    throw new Error(`Set a unique ${key} (8–72 UTF-8 bytes).`);
  return password;
}

export async function seed(
  prisma: PrismaClient,
  env: NodeJS.ProcessEnv = process.env,
) {
  const demo = env.SEED_DEMO === "true";
  if (demo && env.NODE_ENV === "production")
    throw new Error("SEED_DEMO must be false in production.");
  if (env.SEED_DEMO !== undefined && !["true", "false"].includes(env.SEED_DEMO))
    throw new Error("SEED_DEMO must be true or false.");
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!email || !isEmail(email) || email.length > 254)
    throw new Error("Set a valid ADMIN_EMAIL.");
  const rounds = Number(env.BCRYPT_ROUNDS ?? 12);
  if (!Number.isInteger(rounds) || rounds < 10 || rounds > 15)
    throw new Error("BCRYPT_ROUNDS must be 10–15.");
  const accounts: {
    name: string;
    email: string;
    role: Role;
    password: string;
  }[] = [
    {
      name: "TrustFirst Administrator",
      email,
      role: Role.ADMIN,
      password: passwordFrom(env, "ADMIN_PASSWORD"),
    },
  ];
  if (demo)
    accounts.push(
      {
        name: "Pius",
        email: "pius@trustfirst.test",
        role: Role.SELLER,
        password: passwordFrom(env, "DEMO_SELLER_PASSWORD"),
      },
      {
        name: "Kevine",
        email: "kevine@trustfirst.test",
        role: Role.BUYER,
        password: passwordFrom(env, "DEMO_BUYER_PASSWORD"),
      },
    );
  if (
    new Set(accounts.map((account) => account.email)).size !== accounts.length
  )
    throw new Error(
      "ADMIN_EMAIL must differ from demonstration account emails.",
    );
  const hashed = await Promise.all(
    accounts.map(async (account) => ({
      ...account,
      password: await bcrypt.hash(account.password, rounds),
    })),
  );
  await prisma.$transaction(
    async (tx) => {
      for (const account of hashed) {
        const existing = await tx.user.findUnique({
          where: { email: account.email },
        });
        if (existing && existing.role !== account.role)
          throw new Error(
            "A seed email belongs to a different role. No accounts were changed.",
          );
        // Existing passwords and account data are deliberately preserved.
        await tx.user.upsert({
          where: { email: account.email },
          create: account,
          update: {},
        });
      }
      if (!demo) return;
      const sellerUser = await tx.user.findUniqueOrThrow({
        where: { email: "pius@trustfirst.test" },
      });
      const existingProfile = await tx.seller.findUnique({
        where: { userId: sellerUser.id },
      });
      const seller =
        existingProfile ??
        (await tx.seller.create({
          data: {
            userId: sellerUser.id,
            businessName: "Pius Phones",
            description:
              "Fictional demonstration business selling smartphones and accessories.",
            phone: "0780000000",
            location: "Kigali",
            verificationStatus: VerificationStatus.VERIFIED,
            verificationNote:
              "Fictional demonstration seller information reviewed. External account ownership is seller-declared.",
            verifiedAt: new Date(),
          },
        }));
      let addedAccount = false;
      for (const platform of [
        SocialPlatform.INSTAGRAM,
        SocialPlatform.TIKTOK,
      ]) {
        const username = "pius_phones_rw";
        const existing = await tx.socialAccount.findUnique({
          where: { platform_username: { platform, username } },
        });
        if (existing && existing.sellerId !== seller.id)
          throw new Error(
            "A demonstration social account already belongs to another seller. No data was changed.",
          );
        if (!existing) {
          addedAccount = true;
          await tx.socialAccount.create({
            data: {
              sellerId: seller.id,
              platform,
              username,
              profileUrl:
                platform === SocialPlatform.INSTAGRAM
                  ? "https://www.instagram.com/pius_phones_rw/"
                  : "https://www.tiktok.com/@pius_phones_rw",
            },
          });
        }
      }
      // Normal seeding cannot reinstate rejected/suspended sellers or bypass re-review.
      if (
        existingProfile &&
        addedAccount &&
        seller.verificationStatus === VerificationStatus.VERIFIED
      )
        await tx.seller.update({
          where: { id: seller.id },
          data: {
            verificationStatus: VerificationStatus.PENDING,
            verificationNote: null,
            verifiedAt: null,
          },
        });
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 15000,
      timeout: 30000,
    },
  );
}

async function main() {
  const prisma = new PrismaClient({ adapter: createDatabaseAdapter() });
  try {
    await seed(prisma);
    console.log(
      "Seed complete. Existing accounts and history were preserved. Passwords come from your private environment file.",
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module)
  void main().catch(() => {
    console.error(
      "Seed failed. Check seed environment variables and database constraints. Existing data was not reset.",
    );
    process.exitCode = 1;
  });
