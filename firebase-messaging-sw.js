importScripts(
  "https://www.gstatic.com/firebasejs/10.12.5/firebase-app-compat.js"
);

importScripts(
  "https://www.gstatic.com/firebasejs/10.12.5/firebase-messaging-compat.js"
);

firebase.initializeApp({
  apiKey: "AIzaSyDBLjm87LYpDyomNtzLh2uTGHYWFM7w44g",
  authDomain: "kive-3c3d2.firebaseapp.com",
  databaseURL: "https://kive-3c3d2-default-rtdb.firebaseio.com",
  projectId: "kive-3c3d2",
  storageBucket: "kive-3c3d2.firebasestorage.app",
  messagingSenderId: "840868529164",
  appId: "1:840868529164:web:eb95d7a07d0c1702ae1a29"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage(function (payload) {
  const notification = payload.notification || {};

  return self.registration.showNotification(
    notification.title || "KIVE Safety Alert",
    {
      body: notification.body || "You have received a safety alert from KIVE."
    }
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();

  event.waitUntil(
    self.clients.openWindow("./trip.html")
  );
});
