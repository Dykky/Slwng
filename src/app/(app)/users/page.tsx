import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import UsersManager from "@/components/UsersManager";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "OWNER") redirect("/dashboard");

  return <UsersManager currentUserId={user.id} />;
}
