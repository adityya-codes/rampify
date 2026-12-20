"use server";

import prisma from "@repo/db/client";
import bcrypt from "bcryptjs";

export type RegisterResult =
  | { ok: true }
  | { ok: false; message: string };

export async function registerUser(input: {
  name: string;
  phone: string;
  password: string;
}): Promise<RegisterResult> {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const password = input.password;

  if (name.length < 2) {
    return { ok: false, message: "Name must be at least 2 characters." };
  }
  if (!/^\d{10}$/.test(phone)) {
    return { ok: false, message: "Enter a valid 10-digit phone number." };
  }
  if (password.length < 6) {
    return { ok: false, message: "Password must be at least 6 characters." };
  }

  const existing = await prisma.user.findUnique({
    where: { number: phone },
    select: { id: true },
  });

  if (existing) {
    return {
      ok: false,
      message: "An account with this phone number already exists.",
    };
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  await prisma.user.create({
    data: {
      name,
      number: phone,
      password: hashedPassword,
      balance: {
        create: {
          amount: 0,
          locked: 0,
        },
      },
    },
  });

  return { ok: true };
}
