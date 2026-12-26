# Deploying to Hostinger (Git → hPanel)

The repository is set up to run on Hostinger shared/cloud hosting **without Node.js**: the compiled frontend (`public/build`) is committed, and a root `.htaccess` sends every request into Laravel's `public/` folder.

## Quickest setup — no SSH (recommended)

1. In hPanel → **Databases → MySQL Databases**, create a database and user, and note the name, username and password.
2. Open **`https://YOUR-DOMAIN/install`** on your phone or computer. Enter the database details and tap **Install**. Leave the admin fields blank to use the default login.
3. Done. The setup page locks itself afterwards.

**Default logins (change the passwords right away; they are public):**

| Who | Where | Login |
|---|---|---|
| Admin | `/staff` | `admin@bhatkalmobilehub.in` / `ChangeMe@2026` |
| Support | `/staff` | `support@bhatkalmobilehub.in` / `Support@2026` |
| Cellular Shop owner | `/login` | email `cellularshop@bhatkalmobilehub.in`, code `998001` |
| New customer / technician | `/login` | any new number, OTP `998001` (sign up) |

**Store data:** the site ships with one shop, **Cellular Shop**, stocked with phones from all major brands plus covers and screen guards for every model. To wipe all store data (keeping admin and support logins) and reload that catalogue: **Admin → Settings → Reset store data**, or over SSH `php artisan bmh:reset-store`.

To delete every **other** shop and keep the Cellular Shop exactly as it is (its products and photos, plus customers, technicians and staff logins): **Admin → Settings → Keep only Cellular Shop**, or over SSH `php artisan db:seed --class=KeepOnlyCellularShopSeeder --force`.

**Testing phase:** OTP `998001` signs in **any** phone number, so testers can register as customer, shop owner or technician with their own numbers.

### Before launch checklist
1. Connect an SMS provider for real OTPs (e.g. Twilio Verify or MSG91; SendGrid sends email only).
2. Set `OTP_TEST_CODE=off` in `.env`.
3. Change the admin and support passwords in **Admin → My account**.
4. Set `STATUS_PAGE=false` in `.env`.

The `/status` page lists items 2 and 3 as ⚠ reminders until they're done.

## Where to install: domain root or a folder

The app works in either place, with the same code:

| Install path in hPanel → Git | Site address | `APP_URL` in `.env` |
|---|---|---|
| *(empty)* → `public_html` | `https://devpulsetech.com` | `https://devpulsetech.com` |
| `easymobile` → `public_html/easymobile` | `https://devpulsetech.com/easymobile` | `https://devpulsetech.com/easymobile` |

If your main website already uses `devpulsetech.com`, install into a folder such as **`easymobile`** so the two sites don't overwrite each other. `APP_URL` **must include the folder**, otherwise image links break. The app detects the folder automatically for its pages, API calls and assets. The API is always at `<site address>/api/v1/...`; no separate subdomain is needed.

## 1. One-time hPanel setup

1. **PHP version** — hPanel → *Advanced → PHP Configuration* → select **PHP 8.3** (or newer). Enable the extensions `pdo_mysql`, `mbstring`, `fileinfo`, `gd`, `intl` and `bcmath`. Most of these are on by default.
2. **Database** — hPanel → *Databases → MySQL Databases*. Create a database and a user, and note the name, user and password. Hostinger prefixes them, e.g. `u123456789_bmh`.
3. **Git** — hPanel → *Advanced → Git*:
   * Repository: `https://github.com/anwarhk-19/Easymobile.git` (if the repo is private, add the SSH deploy key that hPanel shows you to GitHub → repo → Settings → Deploy keys)
   * Branch: `master`
   * Install path: **empty** to deploy into `public_html`, or **`easymobile`** to deploy into `public_html/easymobile` (see the table above)
   * After creating it, enable **Auto deployment** and add the webhook URL that hPanel gives you to GitHub → Settings → Webhooks.
4. **SSH** — hPanel → *Advanced → SSH Access* → enable it. You need SSH once for setup and after each deploy.

## 2. First deploy (over SSH)

```bash
cd ~/domains/YOUR-DOMAIN/public_html      # the folder the Git deploy wrote to (add /easymobile for a folder install)
cp .env.example .env
nano .env
```

Set these values in `.env`:

```dotenv
APP_NAME="Bhatkal Mobile Hub"
APP_ENV=production
APP_DEBUG=false
APP_URL=https://YOUR-DOMAIN          # folder install: https://devpulsetech.com/easymobile

DB_CONNECTION=mysql
DB_HOST=localhost
DB_PORT=3306
DB_DATABASE=u123456789_bmh
DB_USERNAME=u123456789_bmh
DB_PASSWORD=your-db-password

QUEUE_CONNECTION=sync        # no background worker on shared hosting
CACHE_STORE=database
SESSION_DRIVER=database

ADMIN_EMAIL=you@yourdomain.com
ADMIN_PASSWORD=a-strong-password   # required: the production seeder refuses to run without it
OTP_EXPOSE_CODE=false
```

Then run:

```bash
bash deploy.sh                # composer install, app key, migrations, storage link, caches
php artisan db:seed --force   # roles, Bhatkal areas, categories, brands/models, admin account, templates
```

Production seeding creates **no sample shops, products or demo accounts**. Sign in at `https://YOUR-DOMAIN/staff` with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

> If `composer` is not found, use `php ~/composer.phar` instead, or run `COMPOSER_BIN="php composer.phar" bash deploy.sh`.
> If `php` points to an older version over SSH, run `PHP_BIN=/opt/alt/php83/usr/bin/php bash deploy.sh` (check with `ls /opt/alt/`).

## 3. Every later deploy

Push to `master`. Hostinger pulls the code automatically if auto-deployment is on; otherwise click *Deploy* in hPanel. Then run this over SSH:

```bash
cd ~/domains/YOUR-DOMAIN/public_html && bash deploy.sh
```

The Git deploy only copies files. It does **not** run Composer or migrations, so always run `deploy.sh` after a deploy.

## 4. Cron job (scheduler)

hPanel → *Advanced → Cron Jobs* → **every minute**:

```
/usr/bin/php /home/u123456789/domains/YOUR-DOMAIN/public_html/artisan schedule:run
```

Replace the user and domain with yours, and use the PHP 8.3 binary path if `/usr/bin/php` is older. The scheduler escalates overdue complaints, sends stock reminders to merchants and cleans up old OTPs.

## 5. Uploaded images (`storage:link`)

`deploy.sh` creates the link `public/storage → storage/app/public`. If Hostinger blocks symlinks, the script prints a warning and product images won't load. In that case run:

```bash
ln -s ../storage/app/public public/storage
```

## Testing logins before SMS is connected

1. Load the Cellular Shop catalogue (one shop, phones from all brands, covers and screen guards for every model):
   ```bash
   php artisan db:seed --class=CellularShopSeeder --force
   ```
2. Add a test code of your choice to `.env`, then run `php artisan config:cache`:
   ```dotenv
   OTP_TEST_CODE=246810
   ```
3. Sign in at `/login` with the Cellular Shop email `cellularshop@bhatkalmobilehub.in`, or any new email to sign up, and that code.

The test code works **only for the demo numbers**. To add your own test numbers, list them, including the demo ones you still want: `OTP_TEST_PHONES=9900000001,9845000101,98XXXXXXXX`. Every test-code login is written to the log. **Before real customers use the site, delete `OTP_TEST_CODE`** and run `php artisan config:cache`.

## Sign-in by email (default)

Customers, shop owners and technicians sign in with a 6-digit code sent to their **email**. New accounts also give a mobile number (not verified) so shops can call them. Set up sending in **Admin → Integrations → Email (SMTP)**. With Hostinger email: host `smtp.hostinger.com`, port `465`, SSL, the full mailbox address as username and its password. Use **Send test email** to check it.

Mobile-number sign-in is **off**. Turn it on in **Admin → Integrations → Login methods** once an SMS provider (Twilio) is set up. Accounts created with only a phone number need an email to sign in: open the user in **Admin → Users** and choose **Add email**.

## ⚠️ Mobile login needs an SMS provider

Customers, merchants and technicians sign in with an **OTP sent by SMS**. The project ships with a *log* SMS driver, which writes the OTP to `storage/logs/laravel.log` instead of sending it. So until a real SMS gateway (MSG91, Fast2SMS, Twilio, etc. — DLT-registered for India) is plugged in, **only the admin (email/password) can sign in on the live site**.

Never set `OTP_EXPOSE_CODE=true` on a public site. It would let anyone sign in as anyone.

## Integrations (Twilio SMS, Cloudflare R2, test OTP) — no SSH needed

Super admin → **Integrations** sets these from the browser:
- **SMS (Twilio):** provider (Log only / Twilio), Account SID, Auth token, Messaging Service SID or From number. Use **Check connection** and **Send a test SMS** to confirm.
- **Photo storage (Cloudflare R2):** this server or R2, plus the keys, bucket, endpoint and public URL. **Test upload** confirms it works.
- **Login testing:** the test OTP (6 digits, or `off`) and the numbers it works for.

Saved values override `.env`. Secret keys are stored encrypted and never shown again. "Remove saved value" switches a field back to the `.env` value. Once Twilio is connected, real OTP SMS are always sent; turn the test OTP off before launch.

## Android app

The `mobile/` folder is an Android app that opens the website. GitHub builds the APK for you:

1. GitHub → **Actions → Android APK → Run workflow**. It also runs on every push to `master` that changes `mobile/`.
2. Open the finished run and download **bhatkal-mobile-hub-apk** under *Artifacts*. It's a zip containing the `.apk`.
3. Website → **Admin → Android app** → upload the `.apk` with its version and notes.
4. Customers download it from **`/app`**. The home page and footer link there. Apps can also check for updates with `GET /api/v1/app/android`.

Builds are debug-signed until you add a signing key (see `mobile/README.md`); that's fine for testing. If an upload fails with "bigger than the server allows", raise `upload_max_filesize` and `post_max_size` in hPanel → Advanced → PHP Configuration.

## Adding product photos in bulk

**From the shop portal:** go to **Products → Bulk photos**, select many photos at once and tap **Upload**. Each photo is matched by its file name:
- `samsung-galaxy-s24.jpg` → every Galaxy S24 variant. Extra photos: `samsung-galaxy-s24-2.jpg`, `-3`…
- A product SKU as the file name (e.g. `PH-APP-IPHONE16-128.jpg`) → that one product.

The page lists every phone that still needs a photo, with the exact file name to use (tap to copy). Tick "Replace existing photos" to swap photos instead of adding.

**With the seeder (over SSH):** upload the photos with hPanel → File Manager to `storage/app/phone-images/` in the site folder, then run:
```bash
php artisan db:seed --class=PhoneImagesSeeder --force
```
Matched photos move to `storage/app/phone-images/done/`, so running it again never adds duplicates. Unmatched files stay and are listed.

Photos go to Cloudflare R2 when `MEDIA_DISK=r2`, otherwise to the server.

## Product photos on Cloudflare R2 (optional)

By default, uploaded photos are stored on this server. To store them in a Cloudflare R2 bucket instead:

1. In Cloudflare → **R2**, open your bucket → **Settings** → **Public access**. Turn on the **r2.dev subdomain** (or connect a custom domain) and copy that public URL.
2. Add these lines to `.env` on the server (hPanel → File Manager can edit it). **Never commit keys to Git.**
   ```dotenv
   MEDIA_DISK=r2
   R2_ACCESS_KEY_ID=your-access-key-id
   R2_SECRET_ACCESS_KEY=your-secret-access-key
   R2_BUCKET=your-bucket-name
   R2_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
   R2_PUBLIC_URL=https://pub-xxxxxxxx.r2.dev
   ```
3. Run `php artisan config:cache`, then open `/status`. It should show ✓ for "Cloudflare R2 bucket accepts uploads".

New uploads go to R2, and photos uploaded earlier keep working. The API token needs **Object Read & Write** permission on the bucket.

## Troubleshooting

**Easiest check — no SSH needed:** open **`https://YOUR-DOMAIN/status`** on your phone. This page doesn't use the API, so it works even when the API is failing. It checks the database connection, tables, base data, cache, folder permissions, the uploads link and the built frontend. Every failed check (✗) comes with the exact fix. It never shows passwords or server paths. Once the site is live, hide it by setting `STATUS_PAGE=false` in `.env` and running `php artisan config:cache`.


**Run the health check first.** It checks PHP, `.env`, the database, migrations, folder permissions, the storage link, the built frontend, and whether the API answers. Each problem it finds comes with the fix:

```bash
php artisan bmh:doctor
```

**Live logs over SSH.** This works even when the website itself is down:

```bash
php artisan bmh:logs                      # last 50 entries
php artisan bmh:logs -f                   # follow live (Ctrl+C to stop)
php artisan bmh:logs -f --level=error     # only errors and worse
php artisan bmh:logs --grep=SQLSTATE --trace --lines=200
```

**Reading errors:**
- Once the site works, admins can read errors in **Admin → System logs**. That page can filter by level, search, show stack traces, download and clear the log.
- If the API is down, that page can't load. Read the log over SSH instead: `tail -100 storage/logs/laravel.log`.

**The app says "Couldn't reach the server":** open `https://YOUR-DOMAIN/api/v1/meta` directly in a browser. You should see JSON. Anything else (an error page, a blank page, or a download prompt) shows where the problem is. Then run `php artisan bmh:doctor`.


| Symptom | Fix |
|---|---|
| 500 error | Check `storage/logs/laravel.log`. Usually a missing `.env`, an empty `APP_KEY`, wrong DB credentials, or Composer was never run. Run `bash deploy.sh`. |
| "Permission denied" writing logs/cache | `chmod -R 775 storage bootstrap/cache` |
| Page loads but has no styling | Make sure `public/build/manifest.json` exists (it is committed) and that `APP_URL` matches your domain |
| Changed `.env` but nothing changed | Run `php artisan config:cache`; the config is cached |
| Domain shows a directory listing or Hostinger's default page | Delete Hostinger's default `public_html/default.php` / `index.html`, and make sure the repo's `.htaccess` is in `public_html` |
