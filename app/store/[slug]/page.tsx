import { academyBadgeSelect, hasAcademyBadge } from "@/lib/store/academy-badge";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getRoleDashboardPath } from "@/lib/auth/redirects";
import { getSession } from "@/lib/auth/session";
import { getNavUnreadCount } from "@/lib/notifications/get-unread-count";
import { prisma } from "@/lib/prisma";
import PublicNav from "@/components/layout/PublicNav";
import StorefrontTabs from "@/components/storefront/StorefrontTabs";
import StorePageHero from "@/components/storefront/StorePageHero";
import StoreStatsBar from "@/components/storefront/StoreStatsBar";
import StorefrontViewTracker from "@/components/analytics/StorefrontViewTracker";
import { getApprovedPartnerContent } from "@/app/actions/cross-store";
import { getSavedStoreIds, getWishlistProductIds } from "@/app/actions/wishlist";
import { getStoreReviewsNew, getUserStoreReview } from "@/app/actions/reviews";
import { getStoreTimeline } from "@/app/actions/business-timeline";
import styles from "@/components/storefront/storefront.module.css";
import { isStoreSellable } from "@/lib/store/sellable-store";

type WeekSchedule = Record<
  string,
  { closed: boolean; allDay: boolean; slots: { from: string; to: string }[] }
>;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const normalized = slug.trim().toLowerCase();
  if (!normalized) {
    return { title: "Store — LinkWe", description: "Shop on LinkWe" };
  }

  const session = await getSession();

  const store = await prisma.store.findUnique({
    where: { slug: normalized },
    select: {
      name: true,
      tagline: true,
      ownerId: true,
      status: true,
      owner: { select: { idVerificationStatus: true } },
      logoUrl: true,
      coverPhotoUrl: true,
    },
  });

  if (!store) {
    return { title: "Store — LinkWe", description: "Shop on LinkWe" };
  }

  const isOwner = session != null && store.ownerId === session.userId;
  const isAdmin = session?.role === "ADMIN";
  if (!isStoreSellable(store) && !isOwner && !isAdmin) {
    return { title: "Store — LinkWe", description: "Shop on LinkWe" };
  }

  const image = store.coverPhotoUrl ?? store.logoUrl;
  return {
    title: `${store.name} — LinkWe`,
    description: store.tagline ?? "Shop on LinkWe",
    openGraph: image ? { images: [{ url: image, alt: store.name }] } : undefined,
    twitter: image ? { card: "summary_large_image", images: [image] } : undefined,
  };
}

export default async function PublicStorePage({ params }: Props) {
  const session = await getSession();
  const navUser = session
    ? await prisma.user.findUnique({ where: { id: session.userId } })
    : null;
  const continueHref = navUser ? getRoleDashboardPath(navUser.role) : null;

  const unreadCount = await getNavUnreadCount();

  const { slug } = await params;
  const normalized = slug.trim().toLowerCase();
  if (!normalized) {
    notFound();
  }

  const store = await prisma.store.findUnique({
    where: { slug: normalized },
    select: {
      id: true,
      ownerId: true,
      academyCourse: academyBadgeSelect,
      name: true,
      slug: true,
      tagline: true,
      categoryId: true,
      region: true,
      logoUrl: true,
      description: true,
      coverPhotoUrl: true,
      status: true,
      isAvailableNow: true,
      images: {
        select: { id: true, url: true, position: true },
        orderBy: { position: "asc" },
      },
      openingHours: true,
      tags: true,
      amenities: true,
      policies: true,
      latitude: true,
      longitude: true,
      address: true,
      socialLinks: true,
      owner: {
        select: {
          fullName: true,
          idVerificationStatus: true,
        },
      },
      _count: {
        select: { savedBy: true },
      },
    },
  });

  if (!store) {
    notFound();
  }

  const isOwner = session != null && store.ownerId === session.userId;
  const isAdmin = session?.role === "ADMIN";
  const canEditStore = isOwner || isAdmin;

  if (!isStoreSellable(store) && !canEditStore) {
    notFound();
  }

  const [savedStoreIds, wishlistProductIds] = await Promise.all([getSavedStoreIds(), getWishlistProductIds()]);
  const isSaved = savedStoreIds.includes(store.id);

  const [reviewData, userReview, { items: partnerItems }, timelinePosts] = await Promise.all([
    getStoreReviewsNew(store.id),
    getUserStoreReview(store.id),
    getApprovedPartnerContent(store.id),
    getStoreTimeline(store.id),
  ]);

  const socialLinks = Object.fromEntries(
    Object.entries(
      store.socialLinks != null &&
        typeof store.socialLinks === "object" &&
        !Array.isArray(store.socialLinks)
        ? (store.socialLinks as Record<string, string>)
        : {},
    ).filter(([, url]) => typeof url === "string" && url.trim().length > 0),
  ) as Record<string, string>;
  const hasSocialLinks = Object.keys(socialLinks).length > 0;

  const openingHours =
    store.openingHours != null && typeof store.openingHours === "object"
      ? (store.openingHours as WeekSchedule)
      : null;

  const products = await prisma.product.findMany({
    where: {
      storeId: store.id,
      isPublished: true,
      isArchived: false,
      isService: false,
    },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      price: true,
      compareAtPrice: true,
      images: true,
      category: true,
      stock: true,
      hasVariants: true,
      variants: { select: { attributes: true, stock: true, price: true } },
      isFeatured: true,
      createdAt: true,
    },
  });

  const services = await prisma.product.findMany({
    where: {
      storeId: store.id,
      isPublished: true,
      isArchived: false,
      isService: true,
    },
    select: {
      id: true,
      name: true,
      slug: true,
      price: true,
      compareAtPrice: true,
      images: true,
      category: true,
      serviceType: true,
      serviceDuration: true,
      durationMinutes: true,
      serviceLocation: true,
      quotePriceType: true,
      subscriptionInterval: true,
      isAvailable: true,
      isFeatured: true,
      createdAt: true,
    },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
  });

  const events = await prisma.event.findMany({
    where: { storeId: store.id, status: "PUBLISHED", isPublished: true },
    select: { id: true, title: true, slug: true, startDate: true, coverImage: true, venueName: true, region: true, isOnline: true },
    orderBy: { startDate: "desc" },
  });

  const relatedStores = await prisma.store.findMany({
    where: {
      categoryId: store.categoryId,
      slug: { not: store.slug },
      status: "ACTIVE",
    },
    select: {
      id: true,
      ownerId: true,
      academyCourse: academyBadgeSelect,
      name: true,
      slug: true,
      logoUrl: true,
      coverPhotoUrl: true,
      tagline: true,
      region: true,
      categoryId: true,
    },
    take: 6,
    orderBy: { createdAt: "desc" },
  });

  const initials =
    store.name
      .split(/\s+/)
      .filter((w) => w.length > 0)
      .map((w) => w[0] ?? "")
      .join("")
      .slice(0, 2)
      .toUpperCase() || store.name.charAt(0).toUpperCase();

  const isVerified =
    store.status === "ACTIVE" && store.owner.idVerificationStatus === "APPROVED";

  const { academyCourse, ...publicTabsStore } = store;
  const averageRating = reviewData?.average ?? 0;
  const reviewCount = reviewData?.count ?? 0;

  return (
    <div className={styles.page}>
      {!canEditStore ? <StorefrontViewTracker storeId={store.id} /> : null}
      <PublicNav
        appearance="storefront"
        user={
          navUser
            ? { name: navUser.fullName ?? "Account", href: continueHref! }
            : null
        }
        dashboardHref={continueHref ?? undefined}
        unreadCount={unreadCount}
      />

      <div className="relative">
        <StorePageHero
          store={{
            id: store.id,
            name: store.name,
            slug: store.slug,
            tagline: store.tagline,
            logoUrl: store.logoUrl,
            coverPhotoUrl: store.coverPhotoUrl,
            categoryId: store.categoryId,
            region: store.region,
            latitude: store.latitude,
            longitude: store.longitude,
            address: store.address,
          }}
          initials={initials}
          canEditStore={canEditStore}
          isLoggedIn={session != null}
          initialFollowing={isSaved}
          averageRating={averageRating}
          reviewCount={reviewCount}
          isVerified={isVerified}
          courseCertified={isStoreSellable(store) && hasAcademyBadge(store.ownerId, academyCourse)}
          serviceFirst={products.length === 0 && services.length > 0}
          spotlight={products[0] ?? services[0]}
        />
      </div>

      <StoreStatsBar
        productCount={products.length}
        serviceCount={services.length}
        averageRating={averageRating}
        reviewCount={reviewCount}
        isVerified={isVerified}
        followerCount={store._count.savedBy}
      />

      <Suspense fallback={<div className="min-h-[40vh] bg-[#F7F5F2]" />}>
        <StorefrontTabs
          store={publicTabsStore}
          storeId={store.id}
          initialSaved={isSaved}
          followerCount={store._count.savedBy}
          products={products}
          wishlistProductIds={wishlistProductIds}
          services={services}
          events={events.map(event => ({ ...event, startDate: event.startDate.toISOString() }))}
          partnerItems={partnerItems}
          timelinePosts={JSON.parse(JSON.stringify(timelinePosts))}
          relatedStores={relatedStores.map(({ ownerId, academyCourse, ...related }) => ({ ...related, courseCertified: hasAcademyBadge(ownerId, academyCourse) }))}
          openingHours={openingHours}
          socialLinks={socialLinks}
          hasSocialLinks={hasSocialLinks}
          canEditStore={canEditStore}
          reviewData={reviewData as {
            reviews: unknown[];
            count: number;
            average: number;
          }}
          userReview={userReview}
          isLoggedIn={session != null}
        />
      </Suspense>

      <footer className={`${styles.container} ${styles.storeFooter}`}><Link href="/stores">Explore more local stores ↗</Link><span>We people. We business. We marketplace.</span><Link href="/">Back to LinkWe ↗</Link></footer>
    </div>
  );
}
