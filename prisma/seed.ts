import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const owners = [
    {
      name: process.env.SEED_OWNER_DEV1_NAME || "Developer 1",
      email: (process.env.SEED_OWNER_DEV1_EMAIL || "dev1@pramuka.local").toLowerCase(),
      password: process.env.SEED_OWNER_DEV1_PASSWORD || "OwnerDev1!2026",
    },
    {
      name: process.env.SEED_OWNER_DEV2_NAME || "Developer 2",
      email: (process.env.SEED_OWNER_DEV2_EMAIL || "dev2@pramuka.local").toLowerCase(),
      password: process.env.SEED_OWNER_DEV2_PASSWORD || "OwnerDev2!2026",
    },
    {
      name: process.env.SEED_OWNER_PEMBINA_NAME || "Pembina Utama",
      email: (process.env.SEED_OWNER_PEMBINA_EMAIL || "pembina@pramuka.local").toLowerCase(),
      password: process.env.SEED_OWNER_PEMBINA_PASSWORD || "Pembina!2026",
    },
  ];

  for (const owner of owners) {
    const passwordHash = await bcrypt.hash(owner.password, 12);
    await prisma.user.upsert({
      where: { email: owner.email },
      update: {
        name: owner.name,
        role: Role.OWNER,
        isActive: true,
      },
      create: {
        name: owner.name,
        email: owner.email,
        passwordHash,
        role: Role.OWNER,
        isActive: true,
      },
    });
  }

  await prisma.appSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      organizationName: "Gugus Depan Pramuka",
      defaultCashAmount: 2000,
      initialCashBalance: 0,
    },
  });

  console.log("Seed selesai: 3 akun OWNER dan pengaturan awal siap digunakan.");
}

main()
  .catch((e) => {
    console.error("Gagal menjalankan seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
