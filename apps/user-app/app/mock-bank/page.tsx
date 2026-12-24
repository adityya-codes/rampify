import { MockBankClient } from "@/components/MockBankClient";
import { authOptions } from "@/lib/auth";
import prisma from "@repo/db/client";
import { Button } from "@repo/ui/button";
import { Card } from "@repo/ui/card";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function MockBankPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/");
  }

  const params = await searchParams;
  const token = params.token?.trim() ?? "";

  const txn = token
    ? await prisma.onRampTransaction.findUnique({
        where: { token },
      })
    : null;

  if (!txn || txn.userId !== Number(session.user.id)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md">
          <Card
            title="Invalid Bank Session"
            subtitle="This payment token does not exist or belongs to another account."
          >
            <Link href="/transfer">
              <Button fullWidth>Back to Add Money</Button>
            </Link>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <MockBankClient
      token={txn.token}
      provider={txn.provider}
      amount={txn.amount}
      status={txn.status}
      userName={session.user.name}
    />
  );
}
