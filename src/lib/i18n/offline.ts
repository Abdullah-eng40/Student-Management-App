export const offlineCopy = {
  en:{
    title:"Offline sync",privateDevice:"Enroll only a personal or school-approved device. Shared devices should stay offline-disabled.",
    passphrase:"Offline passphrase",enroll:"Enroll this device",unlock:"Unlock device",lock:"Lock device",revoke:"Revoke device",
    trusted:"Trusted device",locked:"Offline vault locked",notEnrolled:"This device is not enrolled.",busy:"Working...",
    unavailable:"Offline data could not be accessed. Check the passphrase, connection, browser storage and device clock.",
    sync:"Sync now",pause:"Pause notice sync",resume:"Resume notice sync",paused:"Notice sync paused",
    pending:"Pending changes",lastSync:"Last successful sync",never:"Not synced yet",lease:"Trust expires",
    offline:"Offline copy; not live. Withdrawals made elsewhere will appear after reconnecting.",
    synced:"Offline copy synced",storage:"Browser storage",storageUnknown:"Storage estimate unavailable",
    back:"Back to settings",noticeUnlock:"Unlock the trusted device to view cached notices.",blocked:"Offline sync is not available.",
    draft:"Create offline draft",saveDraft:"Save local draft",draftSaved:"Draft queued, not published.",draftTitle:"Title",draftBody:"Description",draftExpiry:"Expiry (device time)",
    retry:"Retry pending changes",history:"Recent changes",leaveWarning:"Unsynced changes will remain locked in this workspace. Leave anyway?",storageWarning:"Offline storage could not be checked. Leave anyway?",
  },
  ur:{
    title:"آف لائن ہم وقت سازی",privateDevice:"صرف ذاتی یا اسکول سے منظور شدہ آلہ رجسٹر کریں۔ مشترکہ آلات پر آف لائن رسائی بند رکھیں۔",
    passphrase:"آف لائن پاس فریز",enroll:"اس آلے کو رجسٹر کریں",unlock:"آلہ کھولیں",lock:"آلہ بند کریں",revoke:"آلے کی اجازت منسوخ کریں",
    trusted:"قابل اعتماد آلہ",locked:"آف لائن ذخیرہ مقفل ہے",notEnrolled:"یہ آلہ رجسٹر نہیں ہے۔",busy:"جاری ہے۔۔۔",
    unavailable:"آف لائن ڈیٹا تک رسائی نہیں ہو سکی۔ پاس فریز، کنکشن، ذخیرہ اور آلے کی گھڑی چیک کریں۔",
    sync:"اب ہم وقت کریں",pause:"نوٹس کی ہم وقت سازی روکیں",resume:"نوٹس کی ہم وقت سازی شروع کریں",paused:"نوٹس کی ہم وقت سازی رکی ہے",
    pending:"زیر التوا تبدیلیاں",lastSync:"آخری کامیاب ہم وقت سازی",never:"ابھی ہم وقت نہیں ہوا",lease:"اعتماد کی میعاد",
    offline:"آف لائن نقل؛ تازہ نہیں۔ دوسرے آلے پر منسوخ ہونے والے نوٹس دوبارہ کنکشن پر ظاہر ہوں گے۔",
    synced:"آف لائن نقل ہم وقت ہوگئی",storage:"براؤزر کا ذخیرہ",storageUnknown:"ذخیرے کا اندازہ دستیاب نہیں",
    back:"ترتیبات پر واپس جائیں",noticeUnlock:"محفوظ نوٹس دیکھنے کے لیے قابل اعتماد آلہ کھولیں۔",blocked:"آف لائن ہم وقت سازی دستیاب نہیں ہے۔",
    draft:"آف لائن مسودہ بنائیں",saveDraft:"مقامی مسودہ محفوظ کریں",draftSaved:"مسودہ قطار میں ہے، شائع نہیں ہوا۔",draftTitle:"عنوان",draftBody:"تفصیل",draftExpiry:"میعاد (آلے کا وقت)",
    retry:"زیر التوا تبدیلیاں دوبارہ بھیجیں",history:"حالیہ تبدیلیاں",leaveWarning:"غیر ہم وقت تبدیلیاں اس جگہ مقفل رہیں گی۔ پھر بھی جائیں؟",storageWarning:"آف لائن ذخیرہ چیک نہیں ہو سکا۔ پھر بھی جائیں؟",
  },
} as const;

export const offlineRosterCopy = {
  en: {
    title: "Offline roster", chooseClass: "Class to save", selectClass: "Select a class",
    save: "Save roster for offline use", saved: "Roster saved on this device.",
    replace: "Saving a class replaces the roster previously saved on this device.",
    stale: "Saved roster may be out of date.", savedAt: "Saved", search: "Search saved roster", empty: "No students match.",
  },
  ur: {
    title: "آف لائن طلبہ کی فہرست", chooseClass: "محفوظ کرنے کے لیے جماعت", selectClass: "جماعت منتخب کریں",
    save: "فہرست آف لائن استعمال کے لیے محفوظ کریں", saved: "فہرست اس آلے میں محفوظ ہو گئی۔",
    replace: "جماعت محفوظ کرنے سے اس آلے پر پہلے سے محفوظ فہرست بدل جائے گی۔",
    stale: "محفوظ فہرست پرانی ہو سکتی ہے۔", savedAt: "محفوظ کیا گیا", search: "محفوظ فہرست میں تلاش کریں", empty: "کوئی طالب علم نہیں ملا۔",
  },
} as const;
