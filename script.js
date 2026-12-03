// Firebase Cloud Messaging Web Push public key
const VAPID_PUBLIC_KEY = "BL3624h-W19TF-TwQfQc_ty2T63lIPfRbTBYcTnqcuAc8-WzGFu7foduUyzgybxSm1mtetiAIRZWuZ_x2eLgUDk";

/* =====================================================
   KIVE - COMPLETE JAVASCRIPT
   Firebase + Live Location + Tracking + Safety Alerts
   ===================================================== */

// 1. FIREBASE CONFIGURATION

const firebaseConfig = {
    apiKey: "AIzaSyDBLjm87LYpDyomNtzLh2uTGHYWFM7w44g",
    authDomain: "kive-3c3d2.firebaseapp.com",
    databaseURL: "https://kive-3c3d2-default-rtdb.firebaseio.com",
    projectId: "kive-3c3d2",
    storageBucket: "kive-3c3d2.firebasestorage.app",
    messagingSenderId: "840868529164",
    appId: "1:840868529164:web:eb95d7a07d0c1702ae1a29",
    measurementId: "G-QC6PDHSN9N"
};

if (typeof firebase !== "undefined") {
    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
    }
} else {
    console.error("Firebase libraries are missing.");
}

const database =
    typeof firebase !== "undefined"
        ? firebase.database()
        : null;


// 2. GLOBAL VARIABLES

let trackingCode = "";
let trustedName = "";
let trustedPhone = "";

let locationWatcher = null;
let countdownInterval = null;

let tripMap = null;
let tripMarker = null;

let trackingMap = null;
let trackingMarker = null;

let activeTrackingRef = null;
let trackingListener = null;


// 3. GENERATE A SIX-CHARACTER TRACKING CODE

function generateTrackingCode() {
    const codeElement = document.getElementById("trackingCode");

    // Only generate a code on the trip page.
    if (!codeElement) {
        return;
    }

    const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

    trackingCode = "";

    for (let i = 0; i < 6; i++) {
        trackingCode += characters.charAt(
            Math.floor(Math.random() * characters.length)
        );
    }

    codeElement.textContent = trackingCode;

    console.log("Tracking code generated:", trackingCode);
}


// 4. START A SAFE TRIP

async function startSafeTrip() {
    if (!database) {
        alert("Firebase is not available. Check your script imports.");
        return;
    }

    const destinationInput = document.getElementById("destination");
    const arrivalInput = document.getElementById("arrivalTime");
    const nameInput = document.getElementById("trustedName");
    const phoneInput = document.getElementById("trustedPhone");
    const codeElement = document.getElementById("trackingCode");

    if (
        !destinationInput ||
        !arrivalInput ||
        !nameInput ||
        !phoneInput ||
        !codeElement
    ) {
        alert(
            "A required form field is missing. " +
            "Check the IDs in trip.html."
        );
        return;
    }

    const destination = destinationInput.value.trim();
    const arrivalTime = arrivalInput.value;

    trustedName = nameInput.value.trim();
    trustedPhone = phoneInput.value.trim();

    if (
        !destination ||
        !arrivalTime ||
        !trustedName ||
        !trustedPhone
    ) {
        alert("Please fill in all trip details.");
        return;
    }

    const arrivalTimestamp = new Date(arrivalTime).getTime();

    if (
        !Number.isFinite(arrivalTimestamp) ||
        arrivalTimestamp <= Date.now()
    ) {
        alert("Please select a future arrival time.");
        return;
    }

    if (!/^[0-9+\-\s()]{7,20}$/.test(trustedPhone)) {
        alert("Please enter a valid trusted contact number.");
        return;
    }

    // Keep the generated code displayed on the page.
    trackingCode = codeElement.textContent.trim();

    if (!/^[A-Z0-9]{6}$/.test(trackingCode)) {
        generateTrackingCode();
        trackingCode = codeElement.textContent.trim();
    }

    const createdAt = Date.now();
    const expiresAt = createdAt + 24 * 60 * 60 * 1000;

    const tripData = {
        trackingCode: trackingCode,
        destination: destination,
        arrivalTime: arrivalTimestamp,
        trustedName: trustedName,
        trustedPhone: trustedPhone,
        status: "SAFE",
        dangerAlert: false,
        createdAt: createdAt,
        expiresAt: expiresAt
    };

    try {
        await database
            .ref("trips/" + trackingCode)
            .set(tripData);

        alert(
            "✅ Trip created successfully!\n\n" +
            "Your tracking code: " + trackingCode
        );

        startCountdown(expiresAt);
        startLocation();

    } catch (error) {
        console.error("Trip creation error:", error);

        alert(
            "❌ Unable to create trip.\n\n" +
            error.message
        );
    }
}


// 5. START LIVE LOCATION SHARING

function startLocation() {
    if (!navigator.geolocation) {
        alert("Your browser does not support geolocation.");
        return;
    }

    if (!trackingCode || !database) {
        alert("Start a trip before sharing your location.");
        return;
    }

    if (locationWatcher !== null) {
        navigator.geolocation.clearWatch(locationWatcher);
        locationWatcher = null;
    }

    locationWatcher = navigator.geolocation.watchPosition(
        showLiveLocation,
        locationError,
        {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0
        }
    );
}


// 6. UPDATE LIVE LOCATION AND TRIP MAP

function showLiveLocation(position) {
    if (!database || !trackingCode) {
        return;
    }

    const latitude = position.coords.latitude;
    const longitude = position.coords.longitude;

    database
        .ref("trips/" + trackingCode)
        .update({
            latitude: latitude,
            longitude: longitude,
            updatedAt: Date.now()
        })
        .catch(function(error) {
            console.error("Location update failed:", error);
        });

    const mapElement = document.getElementById("map");

    // Only create the trip map if this page has a map.
    if (!mapElement || typeof L === "undefined") {
        return;
    }

    if (!tripMap) {
        tripMap = L.map("map").setView(
            [latitude, longitude],
            15
        );

        L.tileLayer(
            "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
                attribution: "&copy; OpenStreetMap contributors"
            }
        ).addTo(tripMap);

        tripMarker = L.marker([latitude, longitude])
            .addTo(tripMap)
            .bindPopup("📍 Your live location");

    } else {
        tripMarker.setLatLng([latitude, longitude]);
        tripMap.setView([latitude, longitude]);
    }

    tripMarker.openPopup();
}


// 7. LOCATION ERROR HANDLING

function locationError(error) {
    console.error("Location error:", error);

    let message = "Unable to get your location.";

    if (error.code === 1) {
        message =
            "Location permission denied. Allow location access in your browser.";
    } else if (error.code === 2) {
        message =
            "Your current location is unavailable. Check your GPS or network.";
    } else if (error.code === 3) {
        message =
            "Location request timed out. Please try again.";
    }

    console.warn(message);

    const status = document.getElementById("locationStatus");

    if (status) {
        status.textContent = message;
    }
}


// 8. 24-HOUR COUNTDOWN

function startCountdown(expiresAt) {
    if (countdownInterval !== null) {
        clearInterval(countdownInterval);
    }

    function updateCountdown() {
        const remaining = expiresAt - Date.now();

        const countdownElement =
            document.getElementById("countdown") ||
            document.getElementById("timer");

        if (remaining <= 0) {
            if (countdownElement) {
                countdownElement.textContent = "⏰ Trip expired";
            }

            clearInterval(countdownInterval);
            countdownInterval = null;

            stopLocation();
            return;
        }

        const hours = Math.floor(remaining / 3600000);

        const minutes = Math.floor(
            (remaining % 3600000) / 60000
        );

        const seconds = Math.floor(
            (remaining % 60000) / 1000
        );

        if (countdownElement) {
            countdownElement.textContent =
                "⏱️ Time remaining: " +
                String(hours).padStart(2, "0") + ":" +
                String(minutes).padStart(2, "0") + ":" +
                String(seconds).padStart(2, "0");
        }
    }

    updateCountdown();

    countdownInterval = setInterval(updateCountdown, 1000);
}


// 9. STOP TRIP AND LOCATION SHARING

async function stopLocation() {
    if (locationWatcher !== null) {
        navigator.geolocation.clearWatch(locationWatcher);
        locationWatcher = null;
    }

    if (countdownInterval !== null) {
        clearInterval(countdownInterval);
        countdownInterval = null;
    }

    if (database && trackingCode) {
        try {
            await database
                .ref("trips/" + trackingCode)
                .update({
                    status: "STOPPED",
                    stoppedAt: Date.now()
                });

        } catch (error) {
            console.error(
                "Could not update trip status:",
                error
            );
        }
    }

    const stopButton = document.getElementById("stopButton");

    if (stopButton) {
        stopButton.disabled = true;
    }

    const countdownElement =
        document.getElementById("countdown") ||
        document.getElementById("timer");

    if (countdownElement) {
        countdownElement.textContent = "🛑 Trip stopped";
    }

    alert("Location sharing has been stopped.");
}


// 10. I'M SAFE CHECK-IN

async function confirmSafe() {
    const status = document.getElementById("safetyStatus");

    if (!trackingCode || !database) {
        alert("Please start a trip first.");
        return;
    }

    try {
        await database
            .ref("trips/" + trackingCode)
            .update({
                status: "SAFE",
                dangerAlert: false,
                safeCheckInAt: Date.now()
            });

        if (status) {
            status.innerHTML =
                "✅ <strong>You're safe!</strong><br><br>" +
                "Your safety status has been confirmed.";
        }

    } catch (error) {
        console.error("Safety check-in error:", error);
        alert("Unable to save your safety check-in.");
    }
}


// 11. I'M IN DANGER — SAVE DANGER ALERT

async function showEmergencyOptions() {
    const status = document.getElementById("safetyStatus");

    if (!trackingCode || !database) {
        alert("Please start a trip first.");
        return;
    }

    const confirmed = confirm(
        "🚨 Are you sure you want to activate a danger alert?"
    );

    if (!confirmed) {
        return;
    }

    try {
        const tripRef = database.ref("trips/" + trackingCode);

        const snapshot = await tripRef.once("value");

        if (!snapshot.exists()) {
            alert("Trip not found in Firebase.");
            return;
        }

        const tripData = snapshot.val();

        if (
            tripData.expiresAt &&
            Date.now() > tripData.expiresAt
        ) {
            alert("This trip has expired.");
            return;
        }

        await tripRef.update({
            status: "DANGER",
            dangerAlert: true,
            dangerTime: Date.now()
        });

        if (status) {
            status.innerHTML =
                "🚨 <strong>DANGER ALERT ACTIVE</strong><br><br>" +
                "Danger status recorded in Firebase.<br><br>" +
                "👤 Trusted person: " +
                (tripData.trustedName || "Not provided") +
                "<br>📱 Contact: " +
                (tripData.trustedPhone || "Not provided");
        }

        alert(
            "🚨 Danger status has been recorded in Firebase."
        );

    } catch (error) {
        console.error("Danger alert error:", error);

        alert(
            "❌ Unable to save danger alert.\n\n" +
            error.message
        );
    }
}


// 12. TRACK SOMEONE — READ LIVE LOCATION AND ALERTS

function trackLocation() {
    if (!database) {
        alert("Firebase is not available.");
        return;
    }

    const input = document.getElementById("trackingInput");
    const status = document.getElementById("trackStatus");

    if (!input || !status) {
        return;
    }

    const code = input.value.trim().toUpperCase();

    if (!/^[A-Z0-9]{6}$/.test(code)) {
        status.textContent =
            "❌ Please enter a valid 6-character code.";
        return;
    }

    status.textContent = "🔍 Finding live location...";

    // Remove the previous listener from its actual reference.
    if (activeTrackingRef && trackingListener) {
        activeTrackingRef.off("value", trackingListener);
    }

    const tripRef = database.ref("trips/" + code);

    activeTrackingRef = tripRef;

    trackingListener = function(snapshot) {
        if (!snapshot.exists()) {
            status.textContent = "❌ Tracking code not found.";

            const dangerAlert =
                document.getElementById("dangerAlert");

            if (dangerAlert) {
                dangerAlert.style.display = "none";
            }

            return;
        }

        const data = snapshot.val();

        console.log("Tracking data:", data);
        console.log("Danger status:", data.status);

        // Show danger alert even if the location is not ready.
        const dangerAlert =
            document.getElementById("dangerAlert");

        if (dangerAlert) {
            if (data.status === "DANGER") {
                dangerAlert.style.display = "block";

                dangerAlert.innerHTML =
                    "🚨 <strong>DANGER ALERT</strong><br><br>" +
                    "The person you are tracking has activated a safety alert.";
            } else {
                dangerAlert.style.display = "none";
            }
        }

        // Check trip expiry.
        if (
            data.expiresAt &&
            Date.now() > data.expiresAt
        ) {
            status.textContent =
                "⏰ This tracking session has expired.";

            tripRef.off("value", trackingListener);
            return;
        }

        if (data.status === "STOPPED") {
            status.textContent =
                "🛑 The traveler has stopped sharing their trip.";
            return;
        }

        // Wait until the first location is available.
        if (
            typeof data.latitude !== "number" ||
            typeof data.longitude !== "number"
        ) {
            status.textContent =
                "⏳ Waiting for the traveler's location...";
            return;
        }

        const latitude = data.latitude;
        const longitude = data.longitude;

        status.textContent =
            "🔴 LIVE LOCATION — Last updated: " +
            (
                data.updatedAt
                    ? new Date(data.updatedAt).toLocaleTimeString()
                    : "Not available"
            );

        const mapElement = document.getElementById("map");

        if (!mapElement || typeof L === "undefined") {
            return;
        }

        if (!trackingMap) {
            trackingMap = L.map("map").setView(
                [latitude, longitude],
                15
            );

            L.tileLayer(
                "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
                {
                    attribution: "&copy; OpenStreetMap contributors"
                }
            ).addTo(trackingMap);

            trackingMarker = L.marker([latitude, longitude])
                .addTo(trackingMap)
                .bindPopup("🔴 Traveler's live location")
                .openPopup();

        } else {
            trackingMarker.setLatLng([latitude, longitude]);
            trackingMap.setView([latitude, longitude]);
        }
    };

    tripRef.on("value", trackingListener);
}


// 13. INITIALIZE WHEN THE PAGE LOADS

document.addEventListener("DOMContentLoaded", function() {
    // Generate a code only when this is the trip page.
    if (document.getElementById("trackingCode")) {
        generateTrackingCode();
    }

    console.log("KIVE JavaScript loaded successfully.");
});


// 14. ENABLE KIVE PHONE NOTIFICATIONS

async function enableKIVENotifications() {
    const status = document.getElementById("notificationStatus");

    if (!status) {
        console.error("Notification status element not found.");
        return;
    }

    try {
        if (!("Notification" in window)) {
            throw new Error(
                "This browser does not support notifications."
            );
        }

        if (!("serviceWorker" in navigator)) {
            throw new Error(
                "Service workers are not supported."
            );
        }

        if (
            typeof firebase === "undefined" ||
            !firebase.messaging
        ) {
            throw new Error(
                "Firebase Messaging is not loaded on this page."
            );
        }

        status.textContent =
            "Requesting notification permission...";

        const permission = await Notification.requestPermission();

        if (permission !== "granted") {
            status.textContent =
                "Notification permission was not granted.";
            return;
        }

        status.textContent =
            "Registering service worker...";

        const registration =
            await navigator.serviceWorker.register(
                "./firebase-messaging-sw.js"
            );

        await navigator.serviceWorker.ready;

        status.textContent =
            "Getting notification token...";

        const messaging = firebase.messaging();

        const token = await messaging.getToken({
            vapidKey: VAPID_PUBLIC_KEY,
            serviceWorkerRegistration: registration
        });

        if (!token) {
            throw new Error(
                "No notification token was returned."
            );
        }

        // Do not expose the token publicly.
        // A secure backend is needed to send alerts to a trusted contact.
        console.log("KIVE notification token received.");

        status.textContent =
            "Notifications enabled on this device. Token received.";

    } catch (error) {
        console.error(
            "KIVE notification setup failed:",
            error
        );

        status.textContent = "Error: " + error.message;
    }
}