import AcademyCourseBadge from "@/components/storefront/AcademyCourseBadge";
import SavedControls from "@/components/customer/SavedControls";
import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Bookmark } from "lucide-react";

import { getSavedStores } from "@/app/actions/wishlist";
import PublicNav from "@/components/layout/PublicNav";
import SaveStoreButton from "@/components/ui/SaveStoreButton";
import { getRoleDashboardPath } from "@/lib/auth/redirects";
import { getRegionLabel } from "@/lib/regions/tt-regions";
import { getSession } from "@/lib/auth/session";
import { getNavUnreadCount } from "@/lib/notifications/get-unread-count";
import { icn } from "@/lib/iconography";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Saved stores",
  description: "Stores you follow on LinkWe.",
};

export default async function SavedStoresPage({ searchParams }: { searchParams: Promise<{q?:string|string[];sort?:string|string[]}> }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  const continueHref = user ? getRoleDashboardPath(user.role) : null;
  const unreadCount = await getNavUnreadCount();

  const params=await searchParams;const query=typeof params.q === "string" ? params.q.trim().slice(0,120) : "";const sort=typeof params.sort === "string" ? params.sort : "recent";
  const all=await getSavedStores();
  const saved=all.filter(item=>`${item.store.name} ${getRegionLabel(item.store.region)}`.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==="name"?a.store.name.localeCompare(b.store.name):0);


  return (
    <div className="min-h-screen bg-[#f0f6fa] pb-mobile-public lg:pb-0">
      <PublicNav
        user={user ? { name: user.fullName ?? "Account", href: continueHref! } : null}
        dashboardHref={continueHref ?? undefined}
        unreadCount={unreadCount}
      />
      <div className="mx-auto max-w-screen-xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex items-center justify-between gap-4 overflow-hidden rounded-[26px] bg-gradient-to-br from-[#174766] via-[#175878] to-[#146581] p-6 text-white shadow-xl sm:p-8">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-200">Your local favourites</p><h1 className="font-display mt-2 text-3xl font-bold text-white">
              Saved <span className="italic text-sky-200">stores</span>
            </h1>
            <p className="mt-1 text-sm text-white/60">
              {saved.length} store{saved.length !== 1 ? "s" : ""} saved
            </p>
          </div>
          <Link
            href="/stores"
            className="shrink-0 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-black uppercase tracking-wide text-white transition-all hover:bg-white/15"
          >
            Browse stores
          </Link>
        </div>

        <SavedControls kind="stores" query={query} sort={sort} total={all.length} shown={saved.length}/>
        {saved.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white py-24 text-center">
            <Bookmark className={`${icn.empty} mb-4`} aria-hidden strokeWidth={1.25} />
            <h2 className="mb-2 text-lg font-bold text-zinc-900">{all.length ? "No saved stores match" : "Your local favourites start here"}</h2>
            <p className="mb-6 text-sm text-zinc-500">{all.length ? "Try a different search, or clear the filters above." : "Follow stores to find them here and see their updates in Timeline."}</p>
            <Link href="/stores" className="rounded-xl bg-[#D4450A] px-6 py-3 text-sm font-bold text-white hover:opacity-90">
              Browse stores
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {saved.map((item) => (
              <div
                key={item.id}
                className="group overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200/60 transition-all hover:-translate-y-0.5 hover:shadow-lg"
              >
                <Link href={`/store/${item.store.slug}`}>
                  <div className="relative h-32 overflow-hidden bg-gradient-to-br from-zinc-800 to-zinc-900">
                    {item.store.coverPhotoUrl ? (
                      <img
                        src={item.store.coverPhotoUrl}
                        alt=""
                        className="h-full w-full object-cover opacity-90 transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div
                        className="h-full w-full"
                        style={{
                          background: "linear-gradient(135deg, #1C1C1A 0%, #3a3935 50%, #D4450A20 100%)",
                        }}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                    <div className="absolute bottom-3 left-3 flex items-end gap-3">
                      <div className="h-12 w-12 overflow-hidden rounded-xl border-2 border-white/90 shadow-lg">
                        {item.store.logoUrl ? (
                          <img src={item.store.logoUrl} alt={item.store.name} className="h-full w-full object-cover" />
                        ) : (
                          <div
                            className="flex h-full w-full items-center justify-center font-black text-white"
                            style={{ background: "linear-gradient(135deg, #D4450A, #E8820C)" }}
                          >
                            {item.store.name[0]?.toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-black text-white">{item.store.name}</p>
                        {item.store.courseCertified && <AcademyCourseBadge className="mt-1"/>}
                        <p className="text-xs text-white/70">{getRegionLabel(item.store.region)}</p>
                      </div>
                    </div>
                  </div>
                </Link>
                <div className="flex items-center justify-between p-4">
                  <div>
                    {item.store.tagline ? (
                      <p className="line-clamp-1 text-xs text-zinc-500">{item.store.tagline}</p>
                    ) : null}
                    <p className="text-xs text-zinc-400">
                      {item.store._count.products} product{item.store._count.products !== 1 ? "s" : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <SaveStoreButton storeId={item.storeId} initialSaved={true} />
                    <Link
                      href={`/store/${item.store.slug}`}
                      className="rounded-xl bg-[#D4450A] px-3 py-2 text-xs font-bold text-white hover:opacity-90"
                    >
                      Visit →
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
