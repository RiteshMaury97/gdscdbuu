export const PLATFORM_IDS = ["gdg", "awsSbgl"] as const;
export type PlatformId = (typeof PLATFORM_IDS)[number];

export const globalIdentityPath = (uid: string) =>
  `globalUsers/${uid}` as const;
export const globalActivityPath = () => "platforms/global/auditLog" as const;
export const globalAuthClientsPath = () =>
  "platforms/global/authClients" as const;
export const globalAuthClientPath = (clientId: string) =>
  `platforms/global/authClients/${clientId}` as const;

export const platformPath = (platformId: PlatformId) =>
  `platforms/${platformId}` as const;

export const platformCollectionPath = (
  platformId: PlatformId,
  collection: string,
) => `${platformPath(platformId)}/${collection}` as const;

export const platformDocumentPath = (
  platformId: PlatformId,
  collection: string,
  documentId: string,
) => `${platformCollectionPath(platformId, collection)}/${documentId}` as const;

export const gdgPaths = {
  users: () => platformCollectionPath("gdg", "users"),
  user: (uid: string) => platformDocumentPath("gdg", "users", uid),
  userAccess: () => platformCollectionPath("gdg", "userAccess"),
  access: (uid: string) => platformDocumentPath("gdg", "userAccess", uid),
  applications: () => platformCollectionPath("gdg", "applications"),
  events: () => platformCollectionPath("gdg", "events"),
  event: (eventId: string) => platformDocumentPath("gdg", "events", eventId),
  registrations: (eventId: string) =>
    `${platformDocumentPath("gdg", "events", eventId)}/registrations` as const,
  registration: (eventId: string, uid: string) =>
    `${platformDocumentPath("gdg", "events", eventId)}/registrations/${uid}` as const,
  activity: (eventId: string) =>
    `${platformDocumentPath("gdg", "events", eventId)}/activity` as const,
  certificates: () => platformCollectionPath("gdg", "certificates"),
  masterData: () => platformCollectionPath("gdg", "masterData"),
  masterDataCategory: (category: string) =>
    platformDocumentPath("gdg", "masterData", category),
  certificate: (certificateId: string) =>
    platformDocumentPath("gdg", "certificates", certificateId),
  certificateScans: (certificateId: string) =>
    `${platformDocumentPath("gdg", "certificates", certificateId)}/scans` as const,
  collection: (name: string) => platformCollectionPath("gdg", name),
  document: (name: string, id: string) => platformDocumentPath("gdg", name, id),
  passwordResetToken: (id: string) =>
    platformDocumentPath("gdg", "passwordResetTokens", id),
  invitations: () => platformCollectionPath("gdg", "invitations"),
  invitation: (id: string) => platformDocumentPath("gdg", "invitations", id),
  offerLetterTemplates: () =>
    platformCollectionPath("gdg", "offerLetterTemplates"),
  offerLetterTemplateVersions: () =>
    platformCollectionPath("gdg", "offerLetterTemplateVersions"),
  offerLetters: () => platformCollectionPath("gdg", "offerLetters"),
  offerLetterAcceptances: () =>
    platformCollectionPath("gdg", "offerLetterAcceptances"),
  legalDocuments: () => platformCollectionPath("gdg", "legalDocuments"),
  legalDocumentVersions: () =>
    platformCollectionPath("gdg", "legalDocumentVersions"),
  documentAcceptances: () =>
    platformCollectionPath("gdg", "documentAcceptances"),
  documentCounters: () => platformCollectionPath("gdg", "documentCounters"),
  tasks: () => platformCollectionPath("gdg", "tasks"),
  taskAssignments: () => platformCollectionPath("gdg", "taskAssignments"),
  taskSubmissions: () => platformCollectionPath("gdg", "taskSubmissions"),
  taskComments: () => platformCollectionPath("gdg", "taskComments"),
  taskActivity: () => platformCollectionPath("gdg", "taskActivity"),
  personalTodos: () => platformCollectionPath("gdg", "personalTodos"),
};
