import { describe, expect, it } from "vitest";
import { PERMISSIONS, ROLES } from "../src/lib/permissions/constants.js";
import { hasActorPermission, hasPermission } from "../src/lib/permissions/matrix.js";
import {
  assertPermission,
  AuthorizationError,
  canAccessAthleteRecord,
  canAccessOrder,
  canAccessScoringSession,
  canManageUserTarget,
  evaluateRouteAccess,
  getDashboardPathForRole,
} from "../src/lib/permissions/guard.js";

describe("Role & Permission Matrix", () => {
  it("gives Super Admin unrestricted permissions across all modules", () => {
    for (const perm of Object.values(PERMISSIONS)) {
      expect(hasPermission(ROLES.SUPER_ADMIN, perm)).toBe(true);
    }
  });

  it("restricts Coach from critical system/user/admin store management", () => {
    expect(hasPermission(ROLES.COACH, PERMISSIONS.TRAINING_MANAGE)).toBe(true);
    expect(hasPermission(ROLES.COACH, PERMISSIONS.SCORING_SESSION_EVALUATE)).toBe(true);
    expect(hasPermission(ROLES.COACH, PERMISSIONS.USERS_MANAGE)).toBe(false);
    expect(hasPermission(ROLES.COACH, PERMISSIONS.SCORING_RULES_MANAGE)).toBe(false);
    expect(hasPermission(ROLES.COACH, PERMISSIONS.SHOP_PRODUCTS_MANAGE)).toBe(false);
    expect(hasPermission(ROLES.COACH, PERMISSIONS.SHOP_PAYMENTS_VERIFY)).toBe(false);
    expect(hasPermission(ROLES.COACH, PERMISSIONS.REPORTS_SALES_READ)).toBe(false);
  });

  it("restricts Member from administrative and coaching operations", () => {
    expect(hasPermission(ROLES.MEMBER, PERMISSIONS.SCORING_SESSION_CREATE_OWN)).toBe(true);
    expect(hasPermission(ROLES.MEMBER, PERMISSIONS.SHOP_CATALOG_READ)).toBe(true);
    expect(hasPermission(ROLES.MEMBER, PERMISSIONS.SHOP_CHECKOUT_CREATE)).toBe(true);
    expect(hasPermission(ROLES.MEMBER, PERMISSIONS.MEMBERS_READ_ALL)).toBe(false);
    expect(hasPermission(ROLES.MEMBER, PERMISSIONS.TRAINING_MANAGE)).toBe(false);
    expect(hasPermission(ROLES.MEMBER, PERMISSIONS.SCORING_SESSION_EVALUATE)).toBe(false);
  });

  it("strictly limits Guest to public home content only", () => {
    expect(hasPermission(ROLES.GUEST, PERMISSIONS.PUBLIC_HOME_READ)).toBe(true);
    expect(hasPermission(ROLES.GUEST, PERMISSIONS.CONTENT_PUBLIC_READ)).toBe(true);
    expect(hasPermission(ROLES.GUEST, PERMISSIONS.SHOP_CATALOG_READ)).toBe(false);
    expect(hasPermission(ROLES.GUEST, PERMISSIONS.DASHBOARD_MEMBER_VIEW)).toBe(false);
    expect(hasPermission(ROLES.GUEST, PERMISSIONS.SCORING_SESSION_READ_OWN)).toBe(false);
  });
});

describe("Route Protection & Role Redirects", () => {
  it("maps each role to its proper post-login dashboard", () => {
    expect(getDashboardPathForRole(ROLES.SUPER_ADMIN)).toBe("/dashboard/admin");
    expect(getDashboardPathForRole(ROLES.COACH)).toBe("/dashboard/coach");
    expect(getDashboardPathForRole(ROLES.MEMBER)).toBe("/dashboard/member");
    expect(getDashboardPathForRole(ROLES.GUEST)).toBe("/");
  });

  it("allows Guest only on /, /login, and /register, blocking all internal URLs", () => {
    expect(evaluateRouteAccess({ role: ROLES.GUEST, pathname: "/" }).allowed).toBe(true);
    expect(evaluateRouteAccess({ role: ROLES.GUEST, pathname: "/login" }).allowed).toBe(true);
    expect(evaluateRouteAccess({ role: ROLES.GUEST, pathname: "/register" }).allowed).toBe(true);

    const blockedRoutes = [
      "/dashboard",
      "/dashboard/admin",
      "/dashboard/scoring",
      "/dashboard/members",
      "/dashboard/shop",
      "/dashboard/shop/orders",
    ];

    for (const route of blockedRoutes) {
      const res = evaluateRouteAccess({ role: ROLES.GUEST, pathname: route });
      expect(res.allowed).toBe(false);
      expect(res.redirectTo).toContain("/login?redirectTo=");
    }
  });

  it("redirects authenticated users away from /login and /register to their dashboard", () => {
    const coachLogin = evaluateRouteAccess({ role: ROLES.COACH, pathname: "/login" });
    expect(coachLogin.allowed).toBe(false);
    expect(coachLogin.redirectTo).toBe("/dashboard/coach");

    const memberRegister = evaluateRouteAccess({ role: ROLES.MEMBER, pathname: "/register" });
    expect(memberRegister.allowed).toBe(false);
    expect(memberRegister.redirectTo).toBe("/dashboard/member");
  });

  it("blocks cross-role dashboard and admin route access", () => {
    const memberToAdmin = evaluateRouteAccess({
      role: ROLES.MEMBER,
      pathname: "/dashboard/admin",
    });
    expect(memberToAdmin.allowed).toBe(false);
    expect(memberToAdmin.redirectTo).toBe("/unauthorized");

    const coachToUsers = evaluateRouteAccess({
      role: ROLES.COACH,
      pathname: "/dashboard/users",
    });
    expect(coachToUsers.allowed).toBe(false);
    expect(coachToUsers.redirectTo).toBe("/unauthorized");

    // Registered Guest (authenticated) can access /dashboard/guest, /scoring, /shop, /training, /membership
    expect(getDashboardPathForRole(ROLES.GUEST, true)).toBe("/dashboard/guest");
    expect(
      evaluateRouteAccess({
        role: ROLES.GUEST,
        isAuthenticated: true,
        pathname: "/dashboard/guest",
      }).allowed
    ).toBe(true);
    expect(
      evaluateRouteAccess({
        role: ROLES.GUEST,
        isAuthenticated: true,
        pathname: "/dashboard/membership",
      }).allowed
    ).toBe(true);
    expect(
      evaluateRouteAccess({
        role: ROLES.GUEST,
        isAuthenticated: true,
        pathname: "/dashboard/scoring",
      }).allowed
    ).toBe(true);
    expect(
      evaluateRouteAccess({
        role: ROLES.GUEST,
        isAuthenticated: true,
        pathname: "/dashboard/shop",
      }).allowed
    ).toBe(true);

    // Registered Guest CANNOT access internal member roster, users, or club analytics
    expect(
      evaluateRouteAccess({
        role: ROLES.GUEST,
        isAuthenticated: true,
        pathname: "/dashboard/members",
      }).redirectTo
    ).toBe("/unauthorized");
    expect(
      evaluateRouteAccess({
        role: ROLES.GUEST,
        isAuthenticated: true,
        pathname: "/dashboard/users",
      }).redirectTo
    ).toBe("/unauthorized");
    expect(
      evaluateRouteAccess({
        role: ROLES.GUEST,
        isAuthenticated: true,
        pathname: "/dashboard/reports",
      }).redirectTo
    ).toBe("/unauthorized");

    const regGuestActor = {
      isAuthenticated: true,
      userId: "user-guest-1",
      role: ROLES.GUEST,
      status: "active",
    };
    expect(hasActorPermission(regGuestActor, PERMISSIONS.MEMBERSHIP_APPLY)).toBe(true);
    expect(hasActorPermission(regGuestActor, PERMISSIONS.LEADERBOARD_READ)).toBe(false);
    expect(hasActorPermission(regGuestActor, PERMISSIONS.MEMBERS_READ_ALL)).toBe(false);

    const coachToSales = evaluateRouteAccess({
      role: ROLES.COACH,
      pathname: "/dashboard/reports/sales",
    });
    expect(coachToSales.allowed).toBe(false);
    expect(coachToSales.redirectTo).toBe("/unauthorized");

    const adminToRules = evaluateRouteAccess({
      role: ROLES.SUPER_ADMIN,
      pathname: "/dashboard/scoring/rules",
    });
    expect(adminToRules.allowed).toBe(true);
  });

  it("blocks inactive or suspended accounts from internal routes and server guards", () => {
    const res = evaluateRouteAccess({
      role: ROLES.MEMBER,
      status: "suspended",
      pathname: "/dashboard/member",
    });
    expect(res.allowed).toBe(false);
    expect(res.redirectTo).toContain("/unauthorized");

    expect(() =>
      assertPermission(
        { userId: "u1", role: ROLES.MEMBER, status: "inactive" },
        PERMISSIONS.SCORING_SESSION_CREATE_OWN
      )
    ).toThrow(AuthorizationError);
  });
});

describe("Ownership & Target Isolation Guards", () => {
  const coachActor = {
    userId: "u-coach-1",
    role: ROLES.COACH,
    status: "active",
    coachId: "coach-1",
    athleteId: null,
  };

  const memberActor = {
    userId: "u-member-1",
    role: ROLES.MEMBER,
    status: "active",
    coachId: null,
    athleteId: "ath-1",
  };

  it("allows Coach to access assigned athletes only, not unassigned ones", () => {
    expect(
      canAccessAthleteRecord({
        actor: coachActor,
        athleteProfile: { id: "ath-1", profile_id: "u-member-1", coach_id: "coach-1" },
        assignedAthleteIds: ["ath-1"],
      })
    ).toBe(true);

    expect(
      canAccessAthleteRecord({
        actor: coachActor,
        athleteProfile: { id: "ath-2", profile_id: "u-member-2", coach_id: "coach-99" },
        assignedAthleteIds: ["ath-1"],
      })
    ).toBe(false);
  });

  it("isolates Member to their own athlete record, scoring sessions, and orders", () => {
    expect(
      canAccessAthleteRecord({
        actor: memberActor,
        athleteProfile: { id: "ath-1", profile_id: "u-member-1" },
      })
    ).toBe(true);

    expect(
      canAccessAthleteRecord({
        actor: memberActor,
        athleteProfile: { id: "ath-2", profile_id: "u-member-2" },
      })
    ).toBe(false);

    expect(
      canAccessScoringSession({
        actor: memberActor,
        session: { athlete_id: "ath-1", recorded_by: "u-member-1", status: "in_progress" },
        mode: "write",
      })
    ).toBe(true);

    expect(
      canAccessScoringSession({
        actor: memberActor,
        session: { athlete_id: "ath-2", recorded_by: "u-member-2", status: "in_progress" },
        mode: "read",
      })
    ).toBe(false);

    expect(
      canAccessScoringSession({
        actor: memberActor,
        session: { athlete_id: "ath-1", recorded_by: "u-member-1", status: "verified" },
        mode: "write",
      })
    ).toBe(false);

    expect(
      canAccessOrder({
        actor: memberActor,
        order: { user_id: "u-member-1" },
        mode: "read",
      })
    ).toBe(true);

    expect(
      canAccessOrder({
        actor: memberActor,
        order: { user_id: "u-member-2" },
        mode: "read",
      })
    ).toBe(false);

    expect(
      canAccessOrder({
        actor: memberActor,
        order: { user_id: "u-member-1" },
        mode: "manage_status",
      })
    ).toBe(false);
  });

  it("prevents Coach from managing Super Admin accounts", () => {
    expect(
      canManageUserTarget({
        actor: coachActor,
        targetProfile: { id: "u-admin-1", primary_role: ROLES.SUPER_ADMIN },
      })
    ).toBe(false);
  });
});
