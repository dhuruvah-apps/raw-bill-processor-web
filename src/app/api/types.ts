import type { components } from './schema';

export type Schemas = components['schemas'];

export type LoginIn = Schemas['LoginIn'];
export type LoginTotpIn = Schemas['LoginTotpIn'];
export type TokenOut = Schemas['TokenOut'];
export type MfaRequiredOut = Schemas['MfaRequiredOut'];
export type UserOut = Schemas['UserOut'];
export type Role = UserOut['role'];
export type TotpSetupOut = Schemas['TotpSetupOut'];
export type TotpEnabledOut = Schemas['TotpEnabledOut'];
export type OidcStatusOut = Schemas['OidcStatusOut'];
export type PracticeOverviewOut = Schemas['PracticeOverviewOut'];
export type ClientOverviewOut = Schemas['ClientOverviewOut'];
export type BillOut = Schemas['BillOut'];
export type BillPage = Schemas['BillPage'];
export type BillEditIn = Schemas['BillEditIn'];
export type ClientBillCounts = Schemas['ClientBillCounts'];
export type ApprovalStatus = BillOut['approval_status'];
export type DecisionIn = Schemas['DecisionIn'];
export type JobOut = Schemas['JobOut'];
export type HeldBillOut = Schemas['HeldBillOut'];
export type ReleaseIn = Schemas['ReleaseIn'];
export type ReleaseOut = Schemas['ReleaseOut'];
export type FailedFileOut = Schemas['FailedFileOut'];
export type ExceptionCounts = Schemas['ExceptionCounts'];
export type MoveTarget = Schemas['MoveTarget'];
export type MoveOut = Schemas['MoveOut'];
export type LineItemOut = Schemas['LineItemOut'];

export const API = '/api/v1';
/** Sent with a cookie-borne refresh: a page on another site cannot add a custom header (the API's CSRF guard). */
export const CLIENT_HEADER = { 'X-GST-Client': 'web' };
