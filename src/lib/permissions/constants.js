export const ROLES = Object.freeze({
  SUPER_ADMIN: "super_admin",
  COACH: "coach",
  MEMBER: "member",
  GUEST: "guest",
});

export const ROLE_LABELS = Object.freeze({
  [ROLES.SUPER_ADMIN]: "Super Admin",
  [ROLES.COACH]: "Pelatih",
  [ROLES.MEMBER]: "Anggota",
  [ROLES.GUEST]: "Tamu",
});

export const ROLE_HOME_ROUTES = Object.freeze({
  [ROLES.SUPER_ADMIN]: "/dashboard/admin",
  [ROLES.COACH]: "/dashboard/coach",
  [ROLES.MEMBER]: "/dashboard/member",
  [ROLES.GUEST]: "/",
});

export const PUBLIC_ROUTES = Object.freeze(["/", "/login", "/register"]);

export const AUTH_ENTRY_ROUTES = Object.freeze(["/login", "/register"]);

export const PERMISSIONS = Object.freeze({
  PUBLIC_HOME_READ: "public:home:read",
  CONTENT_PUBLIC_READ: "content:public:read",

  DASHBOARD_ADMIN_VIEW: "dashboard:admin:view",
  DASHBOARD_COACH_VIEW: "dashboard:coach:view",
  DASHBOARD_MEMBER_VIEW: "dashboard:member:view",
  DASHBOARD_GUEST_VIEW: "dashboard:guest:view",

  MEMBERSHIP_APPLY: "membership:apply",
  MEMBERSHIP_PACKAGES_MANAGE: "membership:packages:manage",
  MEMBERSHIP_APPLICATIONS_VERIFY: "membership:applications:verify",

  USERS_MANAGE: "users:manage",
  ROLES_MANAGE: "roles:manage",
  SYSTEM_SETTINGS_MANAGE: "system:settings:manage",
  ACTIVITY_LOGS_READ: "activity_logs:read",

  MEMBERS_READ_ALL: "members:read_all",
  MEMBERS_READ_ASSIGNED: "members:read_assigned",
  MEMBERS_READ_OWN: "members:read_own",
  MEMBERS_CREATE: "members:create",
  MEMBERS_UPDATE_ASSIGNED: "members:update_assigned",
  MEMBERS_UPDATE_OWN: "members:update_own",
  MEMBERS_DELETE: "members:delete",

  COACHES_MANAGE: "coaches:manage",
  COACHES_READ_OWN: "coaches:read_own",

  TRAINING_READ: "training:read",
  TRAINING_MANAGE: "training:manage",
  TRAINING_DELETE: "training:delete",
  LATBER_READ: "latber:read",
  LATBER_MANAGE: "latber:manage",
  COMPETITIONS_READ: "competitions:read",
  COMPETITIONS_MANAGE: "competitions:manage",
  COMPETITIONS_DELETE: "competitions:delete",

  SCORING_RULES_READ: "scoring:rules:read",
  SCORING_RULES_MANAGE: "scoring:rules:manage",
  SCORING_SESSION_CREATE_OWN: "scoring:session:create_own",
  SCORING_SESSION_CREATE_FOR_ATHLETE: "scoring:session:create_for_athlete",
  SCORING_SESSION_READ_ALL: "scoring:session:read_all",
  SCORING_SESSION_READ_ASSIGNED: "scoring:session:read_assigned",
  SCORING_SESSION_READ_OWN: "scoring:session:read_own",
  SCORING_SESSION_UPDATE_OWN: "scoring:session:update_own",
  SCORING_SESSION_EVALUATE: "scoring:session:evaluate",
  LEADERBOARD_READ: "leaderboard:read",

  CONTENT_MANAGE_CLUB_CORE: "content:manage_club_core",
  CONTENT_MANAGE_EDITORIAL: "content:manage_editorial",

  SHOP_CATALOG_READ: "shop:catalog:read",
  SHOP_CART_MANAGE: "shop:cart:manage",
  SHOP_CHECKOUT_CREATE: "shop:checkout:create",
  SHOP_ORDERS_READ_OWN: "shop:orders:read_own",
  SHOP_ORDERS_READ_ALL: "shop:orders:read_all",
  SHOP_ORDERS_UPDATE_STATUS: "shop:orders:update_status",
  SHOP_PAYMENTS_VERIFY: "shop:payments:verify",
  SHOP_PRODUCTS_MANAGE: "shop:products:manage",
  SHOP_CATEGORIES_MANAGE: "shop:categories:manage",
  SHOP_INVENTORY_MANAGE: "shop:inventory:manage",

  REPORTS_PERSONAL_READ: "reports:personal:read",
  REPORTS_COACHING_READ: "reports:coaching:read",
  REPORTS_CLUB_ALL_READ: "reports:club_all:read",
  REPORTS_SALES_READ: "reports:sales:read",
});

/**
 * Aturan izin akses rute dari yang paling spesifik ke yang umum.
 * Setiap entri berisi prefix rute dan daftar permission (salah satu terpenuhi = diizinkan).
 */
export const ROUTE_PERMISSION_RULES = Object.freeze([
  { prefix: "/dashboard/admin", anyOf: [PERMISSIONS.DASHBOARD_ADMIN_VIEW] },
  { prefix: "/dashboard/coach", anyOf: [PERMISSIONS.DASHBOARD_COACH_VIEW] },
  { prefix: "/dashboard/member", anyOf: [PERMISSIONS.DASHBOARD_MEMBER_VIEW] },
  { prefix: "/dashboard/guest", anyOf: [PERMISSIONS.DASHBOARD_GUEST_VIEW] },
  {
    prefix: "/dashboard/membership/manage",
    anyOf: [PERMISSIONS.MEMBERSHIP_PACKAGES_MANAGE, PERMISSIONS.MEMBERSHIP_APPLICATIONS_VERIFY],
  },
  {
    prefix: "/dashboard/membership",
    anyOf: [
      PERMISSIONS.MEMBERSHIP_APPLY,
      PERMISSIONS.MEMBERSHIP_PACKAGES_MANAGE,
      PERMISSIONS.MEMBERSHIP_APPLICATIONS_VERIFY,
    ],
  },
  { prefix: "/dashboard/users", anyOf: [PERMISSIONS.USERS_MANAGE] },
  {
    prefix: "/dashboard/coaches",
    anyOf: [PERMISSIONS.COACHES_MANAGE, PERMISSIONS.COACHES_READ_OWN],
  },
  {
    prefix: "/dashboard/members",
    anyOf: [
      PERMISSIONS.MEMBERS_READ_ALL,
      PERMISSIONS.MEMBERS_READ_ASSIGNED,
      PERMISSIONS.MEMBERS_READ_OWN,
    ],
  },
  { prefix: "/dashboard/training", anyOf: [PERMISSIONS.TRAINING_READ] },
  { prefix: "/dashboard/latber", anyOf: [PERMISSIONS.LATBER_READ] },
  { prefix: "/dashboard/competitions", anyOf: [PERMISSIONS.COMPETITIONS_READ] },
  {
    prefix: "/dashboard/scoring/rules",
    anyOf: [PERMISSIONS.SCORING_RULES_MANAGE],
  },
  {
    prefix: "/dashboard/scoring",
    anyOf: [
      PERMISSIONS.SCORING_SESSION_READ_ALL,
      PERMISSIONS.SCORING_SESSION_READ_ASSIGNED,
      PERMISSIONS.SCORING_SESSION_READ_OWN,
    ],
  },
  { prefix: "/dashboard/leaderboard", anyOf: [PERMISSIONS.LEADERBOARD_READ] },
  {
    prefix: "/dashboard/content/club-information",
    anyOf: [PERMISSIONS.CONTENT_MANAGE_CLUB_CORE],
  },
  {
    prefix: "/dashboard/content",
    anyOf: [
      PERMISSIONS.CONTENT_MANAGE_CLUB_CORE,
      PERMISSIONS.CONTENT_MANAGE_EDITORIAL,
    ],
  },
  {
    prefix: "/dashboard/shop/manage",
    anyOf: [PERMISSIONS.SHOP_PRODUCTS_MANAGE, PERMISSIONS.SHOP_INVENTORY_MANAGE],
  },
  {
    prefix: "/dashboard/shop/orders/manage",
    anyOf: [PERMISSIONS.SHOP_ORDERS_READ_ALL],
  },
  { prefix: "/dashboard/shop/orders", anyOf: [PERMISSIONS.SHOP_ORDERS_READ_OWN, PERMISSIONS.SHOP_ORDERS_READ_ALL] },
  { prefix: "/dashboard/shop/checkout", anyOf: [PERMISSIONS.SHOP_CHECKOUT_CREATE] },
  { prefix: "/dashboard/shop/cart", anyOf: [PERMISSIONS.SHOP_CART_MANAGE] },
  { prefix: "/dashboard/shop", anyOf: [PERMISSIONS.SHOP_CATALOG_READ] },
  { prefix: "/dashboard/reports/sales", anyOf: [PERMISSIONS.REPORTS_SALES_READ] },
  {
    prefix: "/dashboard/reports/members",
    anyOf: [PERMISSIONS.REPORTS_CLUB_ALL_READ, PERMISSIONS.REPORTS_COACHING_READ],
  },
  {
    prefix: "/dashboard/reports/training",
    anyOf: [PERMISSIONS.REPORTS_CLUB_ALL_READ, PERMISSIONS.REPORTS_COACHING_READ],
  },
  {
    prefix: "/dashboard/reports",
    anyOf: [
      PERMISSIONS.REPORTS_CLUB_ALL_READ,
      PERMISSIONS.REPORTS_COACHING_READ,
      PERMISSIONS.REPORTS_PERSONAL_READ,
    ],
  },
]);
