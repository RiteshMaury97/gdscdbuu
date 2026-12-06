export type UserSettings = {
  notifications: {
    newsletter: boolean;
    eventAnnouncements: boolean;
    eventReminders: boolean;
    certificateIssued: boolean;
    registrationUpdates: boolean;
  };
  privacy: {
    profileVisibleToMembers: boolean;
    showOnTeamPage: boolean;
    certificatesViewableByLink: boolean;
    hidePhoneFromAdmins: boolean;
  };
  preferences: {
    theme: "light" | "dark" | "system";
    startPage: "dashboard" | "events" | "profile";
    timeZone: string;
    dateFormat: "d MMM yyyy" | "dd/MM/yyyy";
    sidebarCollapsed: boolean;
  };
};

export const defaultSettings: UserSettings = {
  notifications: {
    newsletter: false,
    eventAnnouncements: true,
    eventReminders: true,
    certificateIssued: true,
    registrationUpdates: true,
  },
  privacy: {
    profileVisibleToMembers: true,
    showOnTeamPage: false,
    certificatesViewableByLink: true,
    hidePhoneFromAdmins: false,
  },
  preferences: {
    theme: "system",
    startPage: "dashboard",
    timeZone: "Asia/Kolkata",
    dateFormat: "d MMM yyyy",
    sidebarCollapsed: false,
  },
};

export function getSettings(value: unknown): UserSettings {
  const saved =
    value && typeof value === "object" ? (value as Partial<UserSettings>) : {};
  return {
    notifications: { ...defaultSettings.notifications, ...saved.notifications },
    privacy: { ...defaultSettings.privacy, ...saved.privacy },
    preferences: { ...defaultSettings.preferences, ...saved.preferences },
  };
}
