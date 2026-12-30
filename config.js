// ===== הגדרות — למלא פעם אחת =====
const firebaseConfig = {
  apiKey: "AIzaSyApxHSfw4ds9yloYSECLt82fSmsd2LuAd8",
  authDomain: "shefa-zol.firebaseapp.com",
  projectId: "shefa-zol",
  appId: "1:708777031872:web:eaa0c5aae0b7a1bd8b9525",
};
// ברירת מחדל לעובדים. מנהלים אותם מתוך האפליקציה (לשונית עובדים)
const WORKERS = [
  { name: "עובד 1", phone: "972525745602" },
  { name: "עובד 2", phone: "972504627499" }
];
const STORE_NAME = "שפע זול";
const APP_VERSION = "1.6.1";
// וואטסאפ ליוצר (קרדיט בתחתית הדפים). בפורמט בינלאומי, בלי + ובלי 0 בהתחלה, לדוגמה "972501234567"
const CREATOR_PHONE = "972525745602";
const CREDIT_MSG = "שלום, ראיתי את מערכת ההזמנות של שפע זול ואני מעוניין/ת בפיתוח אפליקציה עבור העסק שלי. אשמח לשיחה ולפרטים נוספים 🙂";
function creditHref(){return "https://wa.me/"+CREATOR_PHONE+"?text="+encodeURIComponent(CREDIT_MSG)}
// צ׳אטים/קבוצות שמקבלים הזמנות בטלגרם (נוספים אוטומטית פעם אחת בתחנה)
const TG_DEFAULT_CHATS = [{ id: -2642354142, name: "קבוצת הזמנות" }];
