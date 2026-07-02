// =========================================================
// PRESENCE.JS — نظام الحضور (Online/Offline/Last Seen)
// يُستخدم في كل صفحة بعد تسجيل الدخول
// =========================================================

import { rtdb } from "./firebase-config.js";
import {
  ref,
  onValue,
  onDisconnect,
  set,
  serverTimestamp as rtdbServerTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

export function initPresence(uid) {
  if (!uid) return;

  const myConnectionsRef = ref(rtdb, `presence/${uid}`);
  const connectedRef = ref(rtdb, ".info/connected");

  onValue(connectedRef, (snap) => {
    if (snap.val() === false) return;

    // عند فقد الاتصال (إغلاق التبويب، فصل الشبكة...) يُحدَّث الحالة تلقائيًا من طرف السيرفر
    onDisconnect(myConnectionsRef)
      .set({ state: "offline", lastChanged: rtdbServerTimestamp() })
      .then(() => {
        set(myConnectionsRef, { state: "online", lastChanged: rtdbServerTimestamp() });
      });
  });
}

export function watchPresence(uid, callback) {
  const presenceRef = ref(rtdb, `presence/${uid}`);
  return onValue(presenceRef, (snap) => callback(snap.val()));
}
