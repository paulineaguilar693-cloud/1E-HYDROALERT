# Hydro-Alert 2.0

Flood (baha) and class-suspension alerts for an administrator-selected municipality. Mamburao, Occidental Mindoro is included as the default location.

## Files
    index.html   the page
    style.css    the blue and white design (sections are numbered at the top)
    script.js    all the logic, in 14 labeled sections (see the list at the top of the file)
    server.py    local web server and Google Weather API proxy
    test_server.py   API proxy tests (Python standard library)
    config.php / api/   PHP/MySQL station API and database connection
    database/schema.sql   station/admin tables and the 10 Mamburao station records
    admin_login.php   session-based administrator login
    assets/      Hydro-Alert logo assets (logo-full.svg, logo-icon.svg)

## How to run
The page uses a small Python server so the Google API key stays on the server, not in browser code. Python 3 is required; no packages need to be installed.

1. In Google Cloud, enable the Google Maps Platform Weather API, configure billing, and create an API key restricted to the Weather API and the server's IP address. Set an API quota appropriate for your usage.
2. In PowerShell, set the key for this session and start the app:

       $env:GOOGLE_WEATHER_API_KEY = "your-restricted-key"
       python server.py

3. Open `http://127.0.0.1:8000` in Chrome or Edge. Do not put the key in `script.js`, share it in chat, or commit it to source control.

The proxy binds to localhost by default and caches each location's Google response for 10 minutes. For a public deployment, use a production HTTPS server/proxy and secure the endpoint before exposing it. If the Google API is not configured or is unavailable, the current temperature falls back to Open-Meteo and the app displays the reason. Rainfall, hourly forecasts, and flood data continue to use Open-Meteo. The app rounds Google's temperature to whole °C like Google Search, but the result can still differ because the underlying data may differ. See Google's [current conditions API documentation](https://developers.google.com/maps/documentation/weather/current-conditions).

## PHP + MySQL station dashboard
The per-barangay station dashboard requires PHP, PDO-MySQL, and MySQL. Use XAMPP Apache/MySQL or the matching PHP/MySQL hosting deployment; `python server.py` is only a static preview and deliberately does not serve PHP or SQL files.

1. In phpMyAdmin, create a database (for example `mamburao_flood`) and import `database/schema.sql`. It creates the administrator and station tables and seeds the 10 supplied Mamburao stations with **no reading**.
2. Copy `config.local.php.example` to `config.local.php`. Set the MySQL host, database name, username, and password. Keep `config.local.php` private and out of GitHub. On InfinityFree, use the database host and credentials shown in its control panel.
3. Set a long, random one-time `admin_setup_token` in `config.local.php`, then open `admin_setup.php` through Apache and create the first administrator with a 12-character-minimum password. Remove the one-time token from the config after setup; administrator passwords are stored as `password_hash()` hashes.
4. Open Hydro-Alert through Apache at `http://localhost/mamburao-flood/`, then sign in to station management using **Administrator sign in** on Flood Monitor. Public users can read stations; create, update, and delete requests are also checked by the PHP session and CSRF token. Use HTTPS for production sign-in and station management.

Station levels are administrator-entered prototype values for now; no ESP32 is publishing readings yet. Status is derived from the saved level (SAFE ≤0.50 m, WARNING ≤1.00 m, DANGER >1.00 m). Open-Meteo rainfall is fetched separately at each station's coordinates and is not a water-level measurement.

## Tests
Run the API proxy tests with:

    python -m unittest -v test_server.py

## Demo accounts (Email / Password)
- Administrator: admin@hydroalert.ph / admin123
- Teacher: teacher@hydroalert.ph / teacher123
- Student: student@hydroalert.ph / student123
- Parent: parent@hydroalert.ph / parent123
The main app login uses email and password. Tap a demo chip to fill in those fields automatically.

## CRUD (create, read, update, delete)
| Data | Create | Read | Update | Delete |
|---|---|---|---|---|
| Users | Sign up, or admin "Add user" | Users page | Edit user, verify, reset password; My Profile | Admin delete; "Delete my account" |
| Announcements | Admin suspension notices; verified teachers can post general notices | Home feed (including students and parents) | Teachers edit their own general notices; admin edits notices and controls suspensions | Teachers delete their own general notices; admin can delete any |
| Comments | Post or reply to a comment on an announcement | Threaded under each announcement | Edit your own | Delete your own (admin: any); replies are preserved under the previous parent |
| Flood reports | Admin "New report" | Flood Reports page | Edit, resolve / reopen | Delete |
| Barangay stations | PHP-session admin | Flood Monitor and each matching barangay tile | Admin edits station, coordinates, and water level; status is recalculated | PHP-session admin |
| Barangays | Admin adds a barangay under **Locations** | Locations page, for the selected municipality | Edit the name or flood susceptibility | Delete when no profiles or flood reports refer to it |
| Locations | Admin "Add location" | Locations page | Edit coordinates, manage barangays and susceptibility | Delete when inactive and unused |
| Notifications | Automatic alerts | Notifications page | Mark as read | Delete one / clear all |
| History | Automatic records | History page | - | Delete one / clear all |

## Location setup
Sign in as the School Administrator and open **Locations**. Add each municipality or city with its province/region and latitude/longitude, then select it as the active location. Add that location's barangays and configure each barangay's flood-susceptibility rating. The active location determines which coordinates the weather and flood APIs use. User profiles and flood reports store a municipality association; profiles can be moved by editing the user's location and barangay.

Location and barangay data, active selection, profiles, and reports are saved in this browser's `localStorage`. Open Hydro-Alert tabs in the same browser profile sync flood-setting and risk changes automatically; different browsers/devices still have separate data. Existing Mamburao profiles, reports, and susceptibility settings are migrated to the default Mamburao location. A location cannot be deleted while active or while it has users/reports; a barangay cannot be deleted while a profile or report uses it.

Every account, including the School Administrator, can upload or replace its own profile picture from **My Profile**. Images are resized before being saved with the account in this browser's `localStorage`; they are not shared across different browsers or devices.

Verified teachers can post, edit, and delete their own general announcements for the selected education levels. These appear in every user's Home feed, including students and parents, and do not change the active class-suspension status. The School Administrator can manage all announcements and is the only role that can create or activate / lift official suspension notices.

Only the School Administrator can enable or disable the alarm sound or run the Orange / Red alarm tests. Alerts show on screen and use the alarm sound; they do not speak. Other roles can still receive alerts and view whether sound is enabled, but cannot change or test it. The setting is saved in this browser profile and syncs across its open tabs; it does not sync to other devices.

## Data sources
Google Weather API (current temperature and feels-like temperature, when configured), Open-Meteo Weather API (rain and hourly forecast), and Open-Meteo Flood API (river flow).
The Weather page uses API-provided measurements; local USB thermistor and manual temperature-calibration controls have been removed. The School Administrator can still enter manual weather readings as an offline fallback.

The Mamburao Flood Monitor shows separate station records for Poblacion 1, Poblacion 2, Poblacion 8, Balansay, Fatima (Tii), Pag-asa, Tayamaan, Talabaan, Tangkalan, and San Luis (Ligang). Each station has its own sensor ID and coordinates. Admin-entered water levels are **simulated prototype readings** for the planned ESP32 + HC-SR04 devices; they are stored in MySQL and are visible to public users. Status is derived as SAFE through 0.50 m, WARNING from 0.51 m through 1.00 m, and DANGER from 1.01 m. Open-Meteo provides rainfall at each station, not the water-level value. Sensor readings remain separate from forecast risk and do not trigger evacuation alerts.

## Limits
Most app accounts, comments, settings, and reports are saved inside the browser (localStorage), so they are not shared between different devices. Barangay station records are the exception: they are stored in MySQL and shared through the PHP API.
Station levels are still entered by the administrator; the ESP32 devices do not yet publish data. Before using real readings, calibrate each HC-SR04 against a known reference so sensor-to-water distance is converted to water level. A future device-ingestion API must authenticate each device rather than accept unauthenticated writes.
Weather and flood-risk readings use municipality-center coordinates; the app does not have separate coordinates or hazard-map layers for each barangay. Flood risk is an estimate, not a measured water level. Always follow the responsible local disaster-management and weather authorities' advisories.
