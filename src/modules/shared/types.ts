import React from 'react';
import {
  AppState,
  AuditCategory,
  AuditLogEntry,
  NavPage,
  PermissionAction,
  UserRole,
} from '../../types';

export type AppendAuditFn = (
  prev: AppState,
  category: AuditCategory,
  action: string,
  detail: string,
  overrideRole?: UserRole,
  overrideActorName?: string,
) => AuditLogEntry[];

export type CanDoFn = (page: NavPage, action: PermissionAction) => boolean;

export type GuardActionFn = <T extends unknown[]>(
  page: NavPage,
  action: PermissionAction,
  fn: (...args: T) => void,
  label?: string,
) => (...args: T) => void;

export interface ModuleActionDeps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  appendAudit: AppendAuditFn;
  showToast: (msg: string) => void;
}
