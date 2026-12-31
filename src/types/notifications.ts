export interface TelegramEventToggles {
  warehouseRequest: boolean;
  warehouseReturnRequest: boolean;
  warehouseIssueReturn: boolean;
  ticketCreated: boolean;
  leaveCreated: boolean;
  overtimeCreated: boolean;
  invoiceReminder: boolean;
  nocJobRequest?: boolean;
  nocJobScheduled?: boolean;
  slaWarning?: boolean;
}

export interface TelegramSavedTarget {
  id: string;
  label: string;
  chatId: string;
}

export interface TelegramDivisionRoute {
  divisionId: string;
  enabled: boolean;
  chatId: string;
  sendAlsoToDefault?: boolean;
  events?: Partial<TelegramEventToggles>;
}

export interface TelegramSettings {
  enabled: boolean;
  defaultChatId: string;
  events: TelegramEventToggles;
  savedTargets: TelegramSavedTarget[];
  divisionRoutes?: TelegramDivisionRoute[];
  invoiceReminderDaysBefore?: number;
  lastInvoiceReminderDate?: string;
  lastSlaWarningDate?: string;
}
