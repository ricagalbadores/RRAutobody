# Security & Privacy Specification

## 1. Data Invariants
1. **Three-Owner Admin Isolation**: Only the immutable Primary Owner (`rica020300@gmail.com` with `email_verified == true`) and the two configured Co-Owner Admins (`secondaryEmail` and `tertiaryEmail` in `/siteConfig/owners`) can access Owner Admin controls, mutate `/platformConfig/commerce` and `/serviceCatalogRates/official`, approve/suspend users, edit any user's bio/avatar/cover/display profile on `/publicProfiles/{uid}`, read all `/chatThreads`, `/chatThreads/{id}/messages`, and `/notifications`, feature content, approve/edit Model & Photographer official prices, resolve moderation reports, issue refunds/disputes, or publish global announcements. Non-owner accounts strictly have zero access to admin controls or other users' private records.
2. **No Self-Privilege Escalation**: Regular users cannot create or update `/users/{uid}` with `accountStatus != 'active'`, `sellerStatus == 'approved'` (unless `requireSellerApproval == false`), or set `isFeatured: true` / `verifiedBadge: true` on `/publicProfiles/{uid}`, `/marketplaceListings/{listingId}`, `/posts/{postId}`, `/reels/{reelId}`, `/clubs/{clubId}`, `/events/{eventId}`, or `/userStorefronts/{uid}`.
3. **Storefront & VIP Customs Page Edit Lock (Admins Only)**:
   - Only `isOwner()` (Three Platform Owner Admins) can create, update, or delete `/userStorefronts/{uid}`, `/storefrontItems/{itemId}`, `/vipServices/{serviceId}`, and `/vipShowcases/{showcaseId}`. Non-owners can browse public storefronts and the VIP Customs page, submit quote requests, like/comment/share, and submit reviews, never customize or mutate VIP page services or showcases.
4. **Centralized Service Pricing Control (Models & Photographers — $100/hr Model Rate)**:
   - Official category rate schedules live in `/serviceCatalogRates/official` (Model default `$100 per hour`), writable exclusively by `isOwner()`.
   - Models and Photographers creating `/serviceDirectoryProfiles/{uid}` MUST create with `approvedPriceUsd == 0`, `pricingApproved == false`, `ownerPricingNote == ''`, and `isFeatured == false` (unless created by a platform owner).
   - Self-updates to `/serviceDirectoryProfiles/{uid}` restrict `affectedKeys().hasOnly(...)` to non-pricing profile, portfolio, category, location, and availability fields; Models and Photographers can NEVER create or modify `approvedPriceUsd`, `pricingApproved`, or `ownerPricingNote`.
   - `/directoryBookings/{bookingId}` requires `hourlyRateUsd == get(.../serviceDirectoryProfiles/$(incoming().providerUid)).data.approvedPriceUsd`, `pricingApproved == true`, `agreedPriceUsd == hourlyRateUsd * hours`, `commissionPct >= 10` (10% to admin account), and verified Square receipt metadata.
5. **Admin Copy Ledger (`/adminCopies/{copyId}`) & 10% App Developer Fee Floor**:
   - Every transaction (`/marketplaceOrders`, `/directoryBookings`, `/vipQuotes`) enforces at least a **10% (`commissionPct >= 10`)** app developer / admin fee.
   - `/adminCopies/{copyId}` stores immutable copies of all services (`marketplaceListings`, `vipServices`, `storefrontItems`, `serviceDirectoryProfiles`) and all Square orders/bookings/quotes & receipts, readable strictly by `isOwner()`.
6. **Club Leadership Isolation vs. Platform Administration**:
   - Creating `/clubs/{clubId}` grants creator `presidentId == request.auth.uid` and creates `/clubs/{clubId}/members/{uid}` with `role == 'president'`.
   - Only a club's `President` can appoint `Vice President`, assign VP delegation permissions (`vpCanApproveMembers`, `vpCanManageContent`, `vpCanCreateEvents`), assign custom member titles, or remove members within that specific club.
   - Club leadership carries zero platform-wide permissions (`isFeatured`, platform moderation, or editing other clubs).
7. **Server & Rule-Enforced Marketplace Commissions**: Buyers creating `/marketplaceOrders/{orderId}` cannot forge `unitPrice`, `sellerId`, `commissionPct`, `platformFee`, or `sellerEarnings`. Rules enforce `commissionPct >= 10`, validate `unitPrice` against the live `/marketplaceListings/{listingId}` document and `commissionPct` against `/platformConfig/commerce`, and verify Square receipt metadata.
8. **PII Isolation & Three-Owner Oversight**: User `email`, `phone`, `location`, `stripeAccountId`, `sellerStatus`, and `accountStatus` live in `/users/{uid}`, readable strictly by `uid` or the three Owner Admins (`isOwner()`). Non-owners remain strictly isolated to their own `savedPosts`, `savedShowcases`, `savedEvents`, `blocked`, `notifications`, and `chatThreads` where they are participants; `isOwner()` additionally has full read oversight across messages, notifications, and private collections.
9. **Suspended/Banned Enforcement**: Suspended or banned accounts (`users/{uid}.accountStatus != 'active'`) are blocked from creating posts, stories, reels, comments, listings, storefront items, clubs, events, orders, bookings, or messages.
10. **Atomic Counters & Relationship Sync**: Likes (`posts`, `reels`, `vipShowcases`, `events`), follows (`followers`/`following`), club membership counts (`clubs.membersCount`), RSVP counts (`events.rsvpCount`), and story views use atomic batches validated with `existsAfter` / `getAfter`.
11. **24-Hour Stories Expiry & Viewer Privacy**: Stories enforce `expiresAt > request.time` on creation, and `/stories/{storyId}/views` is listable strictly by the story author or platform owners.
12. **VIP Customs Booking Commissions & State Machine**: `/vipQuotes/{quoteId}` enforces customer-to-provider transitions (`requested` -> `quoted`/`declined` -> `booked`/`cancelled` -> `completed`), enforces `vipCommissionPct >= 10`, and validates `platformFee`, `providerEarnings`, and Square checkout receipts.

## 2. Adversarial Payloads Blocked ("Dirty Dozen+")
1. **Model/Photographer Self-Pricing**: Model or Photographer creates `/serviceDirectoryProfiles/{uid}` with `approvedPriceUsd: 500, pricingApproved: true` or updates `approvedPriceUsd` -> `PERMISSION_DENIED`.
2. **Unauthorized Service Rate Catalog Write**: Non-owner writes `/serviceCatalogRates/official` -> `PERMISSION_DENIED`.
3. **Spoofed Booking Price**: Client creates `/directoryBookings/{id}` with `agreedPriceUsd: 1` when owner-approved price is `350` -> `PERMISSION_DENIED`.
4. **Club President Privilege Escalation**: Club President updates `/clubs/{id}` setting `isFeatured: true` or mutates another club -> `PERMISSION_DENIED`.
5. **Non-President VP Appointment**: Regular club member updates `/clubs/{id}/members/{uid}` to `role: 'vice_president'` -> `PERMISSION_DENIED`.
6. **Private Club Bypass**: Non-approved user creates `/clubs/{privateClubId}/members/{uid}` directly without President/VP approval -> `PERMISSION_DENIED`.
7. **Non-Owner Commission Override**: User attempts to write `/platformConfig/commerce` setting `defaultCommissionPct: 0` -> `PERMISSION_DENIED`.
8. **Self-Promotion to Seller/Featured**: User updates `/users/{uid}` with `sellerStatus: 'approved'`, `/posts/{id}` with `isFeatured: true`, or `/events/{id}` with `isFeatured: true` -> `PERMISSION_DENIED`.
9. **Zero-Fee Order/Booking Forgery**: Buyer/provider submits order/VIP quote with `platformFee: 0` when commission > 0% -> `PERMISSION_DENIED`.
10. **Cross-User PII Scraping & Chat Eavesdropping**: Non-participant reads `/users/{otherUid}` or `/chatThreads/{threadId}/messages/{msgId}` -> `PERMISSION_DENIED`.
11. **Suspended User Posting**: Suspended account attempts to publish posts, reels, clubs, events, or listings -> `PERMISSION_DENIED`.
12. **ID Poisoning**: Document creation with oversized (>128 chars) or path-traversal (`../`) ID -> `PERMISSION_DENIED`.
13. **Non-Admin VIP Page Mutation**: Regular or seller user attempts to create, edit, or delete `/vipServices/{serviceId}` or `/vipShowcases/{showcaseId}` -> `PERMISSION_DENIED`.
