export const tabs = [
  { id: "home", path: "" },
  { id: "history", path: "/history" },
  { id: "classes", path: "/classes" },
  { id: "results", path: "/results" },
  { id: "announcements", path: "/announcements" },
  { id: "summary", path: "/summary" },
] as const;

export type WorkspaceId = (typeof tabs)[number]["id"];

export const workspace = {
  en: {
    navigation: "Management",
    skip: "Skip to content",
    status: "This workspace is under development.",
    offline: "You’re offline",
    reconnect: "Reconnect to open the management workspace.",
    tabs: {
      home: { label: "Home", title: "Home" },
      history: { label: "History", title: "History" },
      classes: { label: "Class", title: "Classes" },
      results: { label: "Result", title: "Results" },
      announcements: { label: "Announcement", short: "Notice", title: "Announcements" },
      summary: { label: "Summary", title: "Summary" },
    },
  },
  ur: {
    navigation: "انتظامیہ",
    skip: "مرکزی مواد پر جائیں",
    status: "یہ حصہ ابھی زیرِ تکمیل ہے۔",
    offline: "آپ آف لائن ہیں",
    reconnect: "انتظامی صفحات کھولنے کے لیے دوبارہ انٹرنیٹ سے جڑیں۔",
    tabs: {
      home: { label: "مرکزی", title: "مرکزی صفحہ" },
      history: { label: "لین دین", title: "لین دین" },
      classes: { label: "جماعتیں", title: "جماعتیں" },
      results: { label: "نتائج", title: "نتائج" },
      announcements: { label: "اعلانات", short: "اعلانات", title: "اعلانات" },
      summary: { label: "خلاصہ", title: "خلاصہ" },
    },
  },
} as const;
