# Family Health Vault (Android / Expo)

A visual, photo-first Android mobile app for organizing family health records (images, X-rays, PDFs, Word docs, spreadsheets, and notes) directly in **Google Drive** — with **no external database**.

## App Interface Preview

![Family Health Vault Interface](./docs/app-interface-preview.jpg)

1. **Family Grid (Home):** Shows each family member's photo, name, relation, blood group, and file count. Tap any photo to open their subfolder.
2. **Member Subfolder & Visit Sections:** Groups reports from a hospital checkup (blood PDFs, X-ray images, prescriptions, bills) together under one date card, with **+ Add files** to append more later.
3. **Multi-File Uploader:** Snap multiple camera shots or multi-select photos, PDFs, and Office documents in one batch.

---

## How Google Drive Storage Works (Zero Database)
- Root folder in Google Drive: `Family Health Records/`
- Each family member gets their own subfolder: `Family Health Records/<Member Name>/`
  - `profile_photo.jpg` — the person's portrait shown on the Home grid
  - `member.json` — name, relation, blood group, DOB, notes, card color
  - Individual records OR **Hospital Visit / Date subfolders** (e.g. `2026-12-15 - Full Body Checkup/`) storing multiple PDFs, X-ray images, prescriptions, and bills together on that date
- Uses the privacy-focused `https://www.googleapis.com/auth/drive.file` scope so the app only accesses folders and files it creates or opens.
- Includes a **Local Preview Mode** out of the box so you can test every screen, multi-file visit sections, and upload real files locally before connecting Google Drive.

---

## Prerequisites & Starting the Local Server

Expo SDK 58 requires **Node.js `>=22.13.0`**.

1. **Check / switch Node version (if using `nvm` on Windows):**
   ```powershell
   nvm use 22.24.0
   node -v   # should print v22.24.0 (or >= 22.13.0)
   ```
   *(If you ever see `TypeError: URL.parse is not a function`, it means Node `<22` is active — run `nvm use 22.24.0` and restart the server.)*

2. **Install dependencies (first time only):**
   ```powershell
   cd C:\Users\hp\Documents\FamilyHealthRecords
   npm install --legacy-peer-deps
   ```

3. **Start the Expo dev server:**
   ```powershell
   cd C:\Users\hp\Documents\FamilyHealthRecords
   npx expo start
   ```
   - If your PC and phone are on different Wi-Fi subnets or a firewall blocks port `8081`, run:
     ```powershell
     npx expo start --tunnel
     ```
   - Press `r` in the terminal to reload, or `Ctrl+C` to stop the server.

---

## Run on Your Android Phone

### Option 1: Instant preview with Expo Go (Local Preview Mode)
1. Install **Expo Go** from the Google Play Store on your Android phone.
2. Make sure your PC and phone are on the same Wi-Fi (or start Expo with `--tunnel`).
3. Run `npx expo start` and scan the QR code with Expo Go.

### Option 2: Build a standalone Android `.apk` (Required for Google Drive Sign-In)
Google OAuth blocks raw `exp://` Expo Go redirect URLs, so **real Google Drive login on Android works in a standalone `.apk` or Development Build** (which uses the registered `familyhealthvault://oauth2redirect` scheme):
```powershell
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```
Download and install the generated `.apk` on your Android phone.

---

## How to Add Google Drive Access (Step-by-Step)

### Step 1: Create a Google Cloud Project & Enable Drive API
1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create a new project (e.g. `Family Health Vault`).
2. Open **APIs & Services → Library**, search for **Google Drive API**, and click **Enable**.

### Step 2: Configure the OAuth Consent Screen
1. Go to **APIs & Services → OAuth consent screen** (or **Google Auth Platform**).
2. Choose **External** and fill in App Name (`Family Health Vault`) and your email.
3. Under **Scopes / Data Access**, add:
   - `openid`
   - `.../auth/userinfo.email`
   - `.../auth/userinfo.profile`
   - `https://www.googleapis.com/auth/drive.file`
4. Under **Audience → Test users**, add the Gmail account(s) of your family members who will sign in (while the app is in Testing mode, only listed test users can sign in).

### Step 3: Create an Android OAuth Client ID
1. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
2. Select **Application type: Android**.
3. Set **Package name** to:
   ```text
   com.familyhealth.vault
   ```
4. Paste your **SHA-1 certificate fingerprint**:
   - If you built with EAS (`eas build -p android --profile preview`), run `npx eas-cli@latest credentials -p android` to view your Android Keystore SHA-1 fingerprint.
5. Copy the generated **Client ID** (looks like `123456789-xxxx.apps.googleusercontent.com`).

### Step 4: Connect inside the App
1. Install and open the `.apk` on your Android phone.
2. Tap the **Settings (gear icon)** at the top-right of the Home screen.
3. Paste your **Android OAuth Client ID** and tap **Save OAuth Settings**.
4. Tap **Allow Google Drive Access**, sign in with your Google account, and tap **Allow** on the Drive permission prompt.
5. The app will automatically create `Family Health Records/` in your Google Drive and sync every member folder, photo, PDF, and document there.

---

## Verification Commands
```powershell
npm run typecheck   # TypeScript strict check
npm test            # Unit tests
npx expo-doctor     # Expo dependency & config check
```
