# LS Finance on Android

The latest test build (debug-signed) is `app-ls-finance_MMddyyyyHHmm.apk`, named with its build date and time like the LS Nursery app. It is the same website wrapped as an app.

## Install and try on your phone
1. Phone and PC on the same Wi-Fi.
2. On the PC, start the API for phones: double-click `run-backend-phone.cmd`
   (Windows may ask to allow Python through the firewall: allow it on Private networks).
3. Find the PC's address: run `ipconfig`, note "IPv4 Address" (for example 192.168.0.105).
4. Copy the `app-ls-finance_...apk` file to the phone (cable, Drive or WhatsApp) and open it.
   Allow "Install unknown apps" when asked.
5. In the app's sign-in screen, enter Server address `http://192.168.0.105:8100`, then your user name and password.

## On the phone
My Profile > **This phone**: lock the app with fingerprint, face or screen lock, and a daily 9 am reminder when something needs attention.

## Rebuild after changing the website
From `frontend/`: `npm run mobile:sync`, then in `frontend/android`: `gradlew.bat assembleDebug`.
The file `app-ls-finance_<date time>.apk` appears in `frontend/android/app/build/outputs/apk/debug/`.

## Before putting it on Google Play
- Host the API on the internet over https (Phase 7) and switch `server.androidScheme` in
  `frontend/capacitor.config.ts` to `https` and remove `cleartext`.
- Create a release signing key and build a signed bundle in Android Studio.
- Add a privacy policy page and account-deletion page.
