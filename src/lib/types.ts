// lib/types.js (updated)
import type { Request, Response, NextFunction } from "express";
import { RouteConfig } from "@asteasolutions/zod-to-openapi";

export interface AppRequest extends Request {
  user?: any;
  affiliate?: {
    isActive: any;
    id: string;
    currentBalance: number;
    totalAmountWithdrawn: number;
    totalEarnings: number;
    referralCode: string;
    securityQuestion?: string;
    affiliateType?: "USER" | "ADMIN";
  };
  session?: any;
}

export interface AppResponse extends Response {}

export type AppHandler = (
  req: AppRequest,
  res: AppResponse,
  next: NextFunction
) => Promise<any> | any;

export interface CreateUserData {
  accountName: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  country: string;
  address: string;
  postalCode: string;
  password: string;
  securityQuestion: string;
  securityAnswer: string;
  referralCode?: string;
  timezone?: string;
  isAffiliate?: boolean;
  createSubAccount?: boolean;
  website?: string;
  type: "account";
  businessType?: string;
}

export interface SubAccountData {
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  website?: string;
  locationIds?: string[];
  prospectInfo: {
    firstName: string;
    lastName: string;
    email: string;
  };
}

export interface GHLLocation {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  website?: string;
  timezone: string;
  phone?: string;
  email?: string;
  companyId?: string;
  prospectInfo: {
    firstName: string;
    lastName: string;
    email: string;
  };
}

export interface GHLContact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  locationId: string;
  tags?: string[];
  customFields?: Record<string, any>;
}

export interface GHLWebhookPayload {
  type: string;
  locationId: string;
  contactId?: string;
  data: any;
  timestamp: string;
}

export interface OAuthTokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

export interface CreateUserRequest {
  companyId: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone?: string;
  role: "admin" | "user";
  locationIds: string[];
  type: "account";
  permissions?: {
    // Core campaign permissions
    campaignsEnabled?: boolean;
    campaignsReadOnly?: boolean;

    // Contact management
    contactsEnabled?: boolean;
    contactsBulkActionsEnabled?: boolean;

    // Calendar and events
    calendarsEnabled?: boolean;
    calendarEventsEnabled?: boolean;
    calendarGroupsEnabled?: boolean;

    // Workflows and automation
    workflowsEnabled?: boolean;
    workflowsReadOnly?: boolean;
    triggersEnabled?: boolean;

    // Marketing tools
    funnelsEnabled?: boolean;
    websitesEnabled?: boolean;
    formsEnabled?: boolean;
    surveysEnabled?: boolean;
    quizzesEnabled?: boolean;

    // Media management
    mediasEnabled?: boolean;
    mediasReadOnly?: boolean;

    // Opportunities and sales
    opportunitiesEnabled?: boolean;
    opportunitiesBulkActionsEnabled?: boolean;
    leadValueEnabled?: boolean;

    // Reporting capabilities
    dashboardStatsEnabled?: boolean;
    phoneReportingEnabled?: boolean;
    adwordsReportingEnabled?: boolean;
    facebookAdsReportingEnabled?: boolean;
    attributionsReportingEnabled?: boolean;
    agentReportingEnabled?: boolean;
    reportsEnabled?: boolean;
    prospectingAuditReportEnabled?: boolean;

    // Payment processing
    paymentsEnabled?: boolean;
    paymentRecordsEnabled?: boolean;
    paymentOrdersEnabled?: boolean;
    paymentOrdersExportEnabled?: boolean;
    paymentOrdersImportEnabled?: boolean;
    paymentOrdersCollectEnabled?: boolean;
    paymentSubscriptionsEnabled?: boolean;
    paymentSubscriptionsExportEnabled?: boolean;
    paymentSubscriptionsPauseResumeEnabled?: boolean;
    paymentSubscriptionsShareEnabled?: boolean;
    paymentTransactionsEnabled?: boolean;
    paymentTransactionsExportEnabled?: boolean;
    paymentTransactionsImportEnabled?: boolean;
    refundsEnabled?: boolean;
    paymentTransactionsViewReceiptsEnabled?: boolean;
    paymentTaxesSettingsEnabled?: boolean;
    paymentSettingsEnabled?: boolean;
    recordPaymentEnabled?: boolean;
    exportPaymentsEnabled?: boolean;

    // Products and inventory
    productsEnabled?: boolean;
    productsDeleteEnabled?: boolean;
    productsDuplicateEnabled?: boolean;
    productsBulkActionsEnabled?: boolean;

    // Invoicing
    invoiceEnabled?: boolean;
    invoiceScheduleEnabled?: boolean;
    invoiceTemplateEnabled?: boolean;

    // Reputation management
    reviewsEnabled?: boolean;
    onlineListingsEnabled?: boolean;
    reputationAIAgentsEnabled?: boolean;

    // Communication
    conversationsEnabled?: boolean;
    phoneCallEnabled?: boolean;

    // AI and content
    contentAiEnabled?: boolean;
    elizaEnabled?: boolean;
    textAIAgentsEnabled?: boolean;
    textAIAgentGoalsEnabled?: boolean;
    textAIAgentTrainingEnabled?: boolean;
    voiceAIAgentsEnabled?: boolean;
    voiceAIAgentGoalsEnabled?: boolean;
    voiceAIDashboardEnabled?: boolean;

    // Social media management
    socialPlanner?: boolean;
    socialPlannerPostEnabled?: boolean;
    socialPlannerAccountEnabled?: boolean;
    socialPlannerCategoryEnabled?: boolean;
    socialPlannerCsvEnabled?: boolean;
    socialPlannerGroupEnabled?: boolean;
    socialPlannerHashtagEnabled?: boolean;
    socialPlannerOauthEnabled?: boolean;
    socialPlannerRecurringEnabled?: boolean;
    socialPlannerReviewEnabled?: boolean;
    socialPlannerRssEnabled?: boolean;
    socialPlannerSearchEnabled?: boolean;
    socialPlannerSettingEnabled?: boolean;
    socialPlannerStatEnabled?: boolean;
    socialPlannerTagEnabled?: boolean;
    socialPlannerFiltersEnabled?: boolean;
    socialPlannerMediasEnabled?: boolean;
    socialPlannerWatermarksEnabled?: boolean;
    socialPlannerMetatagEnabled?: boolean;
    socialPlannerFacebookEnabled?: boolean;
    socialPlannerLinkedinEnabled?: boolean;
    socialPlannerTwitterEnabled?: boolean;
    socialPlannerNotificationEnabled?: boolean;
    socialPlannerSnapshotEnabled?: boolean;

    // Marketing and affiliate
    marketingEnabled?: boolean;
    affiliateManagerEnabled?: boolean;
    affiliatePortalEnabled?: boolean;

    // Content management
    bloggingEnabled?: boolean;
    membershipEnabled?: boolean;
    communitiesEnabled?: boolean;
    goKollabEnabled?: boolean;
    certificatesEnabled?: boolean;

    // Advertising
    adPublishingEnabled?: boolean;

    // Prospecting
    prospectingEnabled?: boolean;
    prospectingReportsEnabled?: boolean;

    // Integrations
    privateIntegrationLocationEnabled?: boolean;
    privateIntegrationCompanyEnabled?: boolean;
    nativeIntegrationsEnabled?: boolean;
    wordpressEnabled?: boolean;

    // Utility features
    customMenuLinkEnabled?: boolean;
    qrCodesEnabled?: boolean;

    // User and team management
    usersEnabled?: boolean;
    usersReadOnly?: boolean;
    teamManagementEnabled?: boolean;
    loginAsEnabled?: boolean;

    // Advanced features
    snapshotsApiEnabled?: boolean;
    internalToolsLocationTransferEnabled?: boolean;
    internalToolsBillingEnabled?: boolean;

    // Agency features
    agencyLaunchpadEnabled?: boolean;
    launchpadEnabled?: boolean;

    // Core system permissions
    settingsEnabled?: boolean;
    tagsEnabled?: boolean;
    assignedDataOnly?: boolean;
    bulkRequestsEnabled?: boolean;
    appointmentsEnabled?: boolean;
    botService?: boolean;
  };
}

export type OpenAPIRoute = RouteConfig;
