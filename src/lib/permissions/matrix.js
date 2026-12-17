import { PERMISSIONS, ROLES } from "./constants.js";

const ALL_PERMISSION_VALUES = Object.values(PERMISSIONS);

const MEMBER_PERMISSIONS = [
  PERMISSIONS.PUBLIC_HOME_READ,
  PERMISSIONS.CONTENT_PUBLIC_READ,
  PERMISSIONS.DASHBOARD_MEMBER_VIEW,
  PERMISSIONS.MEMBERS_READ_OWN,
  PERMISSIONS.MEMBERS_UPDATE_OWN,
  PERMISSIONS.TRAINING_READ,
  PERMISSIONS.LATBER_READ,
  PERMISSIONS.COMPETITIONS_READ,
  PERMISSIONS.SCORING_RULES_READ,
  PERMISSIONS.SCORING_SESSION_CREATE_OWN,
  PERMISSIONS.SCORING_SESSION_READ_OWN,
  PERMISSIONS.SCORING_SESSION_UPDATE_OWN,
  PERMISSIONS.LEADERBOARD_READ,
  PERMISSIONS.SHOP_CATALOG_READ,
  PERMISSIONS.SHOP_CART_MANAGE,
  PERMISSIONS.SHOP_CHECKOUT_CREATE,
  PERMISSIONS.SHOP_ORDERS_READ_OWN,
  PERMISSIONS.REPORTS_PERSONAL_READ,
];

const COACH_PERMISSIONS = [
  PERMISSIONS.PUBLIC_HOME_READ,
  PERMISSIONS.CONTENT_PUBLIC_READ,
  PERMISSIONS.DASHBOARD_COACH_VIEW,
  PERMISSIONS.MEMBERS_READ_ASSIGNED,
  PERMISSIONS.MEMBERS_READ_OWN,
  PERMISSIONS.MEMBERS_CREATE,
  PERMISSIONS.MEMBERS_UPDATE_ASSIGNED,
  PERMISSIONS.MEMBERS_UPDATE_OWN,
  PERMISSIONS.COACHES_READ_OWN,
  PERMISSIONS.TRAINING_READ,
  PERMISSIONS.TRAINING_MANAGE,
  PERMISSIONS.LATBER_READ,
  PERMISSIONS.LATBER_MANAGE,
  PERMISSIONS.COMPETITIONS_READ,
  PERMISSIONS.COMPETITIONS_MANAGE,
  PERMISSIONS.SCORING_RULES_READ,
  PERMISSIONS.SCORING_SESSION_CREATE_OWN,
  PERMISSIONS.SCORING_SESSION_CREATE_FOR_ATHLETE,
  PERMISSIONS.SCORING_SESSION_READ_ASSIGNED,
  PERMISSIONS.SCORING_SESSION_READ_OWN,
  PERMISSIONS.SCORING_SESSION_UPDATE_OWN,
  PERMISSIONS.SCORING_SESSION_EVALUATE,
  PERMISSIONS.LEADERBOARD_READ,
  PERMISSIONS.CONTENT_MANAGE_EDITORIAL,
  PERMISSIONS.SHOP_CATALOG_READ,
  PERMISSIONS.SHOP_CART_MANAGE,
  PERMISSIONS.SHOP_CHECKOUT_CREATE,
  PERMISSIONS.SHOP_ORDERS_READ_OWN,
  PERMISSIONS.REPORTS_PERSONAL_READ,
  PERMISSIONS.REPORTS_COACHING_READ,
];

const GUEST_PERMISSIONS = [
  PERMISSIONS.PUBLIC_HOME_READ,
  PERMISSIONS.CONTENT_PUBLIC_READ,
];

export const ROLE_PERMISSION_MAP = Object.freeze({
  [ROLES.SUPER_ADMIN]: new Set(ALL_PERMISSION_VALUES),
  [ROLES.COACH]: new Set(COACH_PERMISSIONS),
  [ROLES.MEMBER]: new Set(MEMBER_PERMISSIONS),
  [ROLES.GUEST]: new Set(GUEST_PERMISSIONS),
});

/**
 * Memeriksa apakah suatu role memiliki satu permission tertentu.
 * Super Admin tidak pernah dibatasi oleh permission role lain.
 * @param {string|null|undefined} role
 * @param {string} permission
 * @returns {boolean}
 */
export function hasPermission(role, permission) {
  if (!role || !permission) return false;
  if (role === ROLES.SUPER_ADMIN) return true;
  const permissionSet = ROLE_PERMISSION_MAP[role];
  return permissionSet ? permissionSet.has(permission) : false;
}

/**
 * Memeriksa apakah role memiliki minimal satu permission dalam daftar.
 * @param {string|null|undefined} role
 * @param {string[]} permissions
 * @returns {boolean}
 */
export function hasAnyPermission(role, permissions) {
  if (!Array.isArray(permissions) || permissions.length === 0) return false;
  return permissions.some((permission) => hasPermission(role, permission));
}

/**
 * Memeriksa apakah role memiliki seluruh permission dalam daftar.
 * @param {string|null|undefined} role
 * @param {string[]} permissions
 * @returns {boolean}
 */
export function hasAllPermissions(role, permissions) {
  if (!Array.isArray(permissions) || permissions.length === 0) return false;
  return permissions.every((permission) => hasPermission(role, permission));
}

/**
 * Mengembalikan seluruh permission yang dimiliki sebuah role.
 * @param {string|null|undefined} role
 * @returns {string[]}
 */
export function getPermissionsForRole(role) {
  const permissionSet = ROLE_PERMISSION_MAP[role];
  return permissionSet ? Array.from(permissionSet) : [];
}
