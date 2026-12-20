import bcrypt from "bcryptjs";
import prisma from "../src/index";

async function main() {
  const alicePassword = await bcrypt.hash("alice", 10);
  const bobPassword = await bcrypt.hash("bob", 10);

  const alice = await prisma.user.upsert({
    where: { number: "9999999999" },
    update: {},
    create: {
      name: "Alice",
      number: "9999999999",
      password: alicePassword,
      balance: {
        create: {
          amount: 20000, // ₹200.00 (20000 paise)
          locked: 0,
        },
      },
      onRampTransactions: {
        create: {
          token: "seed-token-alice-1",
          provider: "HDFC Bank",
          amount: 20000,
          status: "Success",
        },
      },
    },
  });

  const bob = await prisma.user.upsert({
    where: { number: "9999999998" },
    update: {},
    create: {
      name: "Bob",
      number: "9999999998",
      password: bobPassword,
      balance: {
        create: {
          amount: 5000, // ₹50.00 (5000 paise)
          locked: 0,
        },
      },
      onRampTransactions: {
        create: {
          token: "seed-token-bob-1",
          provider: "Axis Bank",
          amount: 5000,
          status: "Success",
        },
      },
    },
  });

  console.log("Seeded users:", {
    alice: { id: alice.id, number: alice.number, name: alice.name },
    bob: { id: bob.id, number: bob.number, name: bob.name },
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err) => {
    console.error("Seed failed:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
