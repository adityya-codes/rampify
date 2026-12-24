"use server";

import prisma, { Prisma } from "@repo/db/client";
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

  const hashedPassword = await bcrypt.hash(password, 10);

  try {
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
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return {
        ok: false,
        message: "An account with this phone number already exists.",
      };
    }
    console.error("Registration error:", err);
    return {
      ok: false,
      message: "Could not create account. Please try again.",
    };
  }
}
