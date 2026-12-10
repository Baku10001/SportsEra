import { getSession } from "@/lib/auth";
import { LiveSync } from "@/components/ui/live-sync";
import { PublicFooter } from "@/components/public/footer";
import { PublicNavbar } from "@/components/public/navbar";

export const dynamic = "force-dynamic";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <PublicNavbar user={session ? { name: session.name, role: session.role } : null} />
      <main className="flex-1">{children}</main>
      <PublicFooter />
      <LiveSync />
    </div>
  );
}
