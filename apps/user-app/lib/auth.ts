import prisma from "@repo/db/client";
import bcrypt from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name: string;
      number: string;
    };
  }

  interface User {
    id: string;
    name: string;
    number: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    number?: string;
  }
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        phone: { label: "Phone Number", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const phone = credentials?.phone?.trim();
        const password = credentials?.password;

        if (!phone || !password) {
          throw new Error("Please enter both phone number and password.");
        }

        const user = await prisma.user.findUnique({
          where: { number: phone },
        });

        if (!user) {
          throw new Error("Invalid phone number or password.");
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
          throw new Error("Invalid phone number or password.");
        }

        return {
          id: String(user.id),
          name: user.name,
          number: user.number,
        };
      },
    }),
  ],
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.number = user.number;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id;
        session.user.number = token.number ?? "";
      }
      return session;
    },
  },
};
