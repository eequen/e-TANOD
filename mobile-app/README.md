# Mobile App (Expo / React Native)

Resident flow for census-matched registration, login, casualty reporting, photo upload, and the pre-disaster checklist.

This app targets Expo SDK 57, React Native 0.86, and React 19. Use Node.js 22.13 or newer.
Registration matches the resident's name and mobile number against census data and stores a user-chosen unique username. Login accepts that username, mobile number, or member ID.

## Run locally

```powershell
cd mobile-app
npm ci
$env:EXPO_PUBLIC_API_URL = "http://localhost:5123"
npm start
```

Use the API host reachable from the device running Expo: Android emulator usually uses `http://10.0.2.2:5123`; iOS simulator can use `http://localhost:5123`; a physical phone needs the computer's LAN IP address and both devices on the same network. The API must be running and reachable first.

Set `EXPO_PUBLIC_API_URL` for the first run on each device. After that the app remembers which URL answered: on every launch it probes `/api/health` across the stored URL, the env var, the Metro host, and the platform defaults, keeps the first one that responds, and retries a failed request once after re-probing — so starting Metro later without the env var no longer breaks the app. The Login and Register screens also have a collapsed "Having trouble connecting? Set server address" panel that tests and saves a URL manually.

For a database created before `disaster_type` was added, apply `database/schema/002_add_disaster_type.sql` once. Do not rerun the destructive seed script to apply this column.

## Current limitations

The app stores the returned session locally for navigation, but the API does not issue or validate authentication tokens yet. Registration matches census name and mobile data but does not perform OTP/identity verification. Treat this as a development prototype; add server-side authorization before using real resident data.
