<?php

namespace App\Support;

use App\Models\Setting;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

/**
 * Integration settings managed in Admin → Integrations (Twilio SMS, Cloudflare R2, test OTP).
 *
 * Values are stored in the settings table (secrets encrypted with APP_KEY) and applied over the .env
 * configuration on every request. A field left empty in the admin falls back to the .env value.
 */
final class Integrations
{
    /** section => field => [config path, .env name, label, secret?] */
    public const FIELDS = [
        'sms' => [
            'sms_driver' => ['services.sms.driver', 'SMS_DRIVER', 'SMS provider', false],
            'twilio_sid' => ['services.sms.twilio.sid', 'TWILIO_ACCOUNT_SID', 'Account SID', false],
            'twilio_token' => ['services.sms.twilio.token', 'TWILIO_AUTH_TOKEN', 'Auth token', true],
            'twilio_messaging_service_sid' => ['services.sms.twilio.messaging_service_sid', 'TWILIO_MESSAGING_SERVICE_SID', 'Messaging Service SID', false],
            'twilio_from' => ['services.sms.twilio.from', 'TWILIO_FROM', 'From number / sender ID', false],
        ],
        'storage' => [
            'media_disk' => ['filesystems.media', 'MEDIA_DISK', 'Store photos on', false],
            'r2_key' => ['filesystems.disks.r2.key', 'R2_ACCESS_KEY_ID', 'Access Key ID', true],
            'r2_secret' => ['filesystems.disks.r2.secret', 'R2_SECRET_ACCESS_KEY', 'Secret Access Key', true],
            'r2_bucket' => ['filesystems.disks.r2.bucket', 'R2_BUCKET', 'Bucket name', false],
            'r2_endpoint' => ['filesystems.disks.r2.endpoint', 'R2_ENDPOINT', 'S3 endpoint', false],
            'r2_public_url' => ['filesystems.disks.r2.url', 'R2_PUBLIC_URL', 'Public URL', false],
        ],
        'mail' => [
            'mail_mailer' => ['mail.default', 'MAIL_MAILER', 'Email sending', false],
            'mail_host' => ['mail.mailers.smtp.host', 'MAIL_HOST', 'SMTP host', false],
            'mail_port' => ['mail.mailers.smtp.port', 'MAIL_PORT', 'SMTP port', false],
            'mail_scheme' => ['mail.mailers.smtp.scheme', 'MAIL_SCHEME', 'Encryption', false],
            'mail_username' => ['mail.mailers.smtp.username', 'MAIL_USERNAME', 'SMTP username (email address)', false],
            'mail_password' => ['mail.mailers.smtp.password', 'MAIL_PASSWORD', 'SMTP password', true],
            'mail_from_address' => ['mail.from.address', 'MAIL_FROM_ADDRESS', 'From address', false],
            'mail_from_name' => ['mail.from.name', 'MAIL_FROM_NAME', 'From name', false],
        ],
        'login' => [
            'phone_login' => ['otp.phone_login', 'PHONE_LOGIN_ENABLED', 'Mobile number sign-in', false],
        ],
        'otp' => [
            'otp_test_code' => ['otp.test_code', 'OTP_TEST_CODE', 'Test OTP code', false],
            'otp_test_phones' => ['otp.test_phones', 'OTP_TEST_PHONES', 'Numbers the test OTP works for', false],
        ],
    ];

    private static function key(string $field): string
    {
        return 'integration.'.$field;
    }

    /** The stored (decrypted) value, or null when the admin hasn't set it. */
    public static function stored(string $field): ?string
    {
        $v = Setting::get(self::key($field), '__none__');
        if ($v === '__none__' || $v === null || $v === '') {
            return null;
        }
        if (self::isSecret($field)) {
            try {
                return Crypt::decryptString($v);
            } catch (Throwable) {
                return null; // APP_KEY changed: the secret can't be read, fall back to .env
            }
        }

        return (string) $v;
    }

    public static function isSecret(string $field): bool
    {
        foreach (self::FIELDS as $fields) {
            if (isset($fields[$field])) {
                return $fields[$field][3];
            }
        }

        return false;
    }

    /** Applies stored values over the configuration. Safe before installation (no DB yet). */
    public static function apply(): void
    {
        try {
            foreach (self::FIELDS as $fields) {
                foreach ($fields as $field => [$path]) {
                    $v = self::stored($field);
                    if ($v === null) {
                        continue;
                    }
                    config([$path => match ($field) {
                        'otp_test_code' => preg_match('/^\d{6}$/', $v) ? $v : null, // "off" disables the test OTP
                        'otp_test_phones' => array_values(array_filter(array_map('trim', explode(',', $v)))),
                        'phone_login' => $v === '1',
                        default => $v,
                    }]);
                }
            }
        } catch (Throwable) {
            // Database not ready (fresh install, migrations running): keep the .env configuration.
        }
    }

    /** Saves a field. Secrets: an empty value keeps the current one. $clear removes it (falls back to .env). */
    public static function save(string $field, ?string $value, bool $clear = false): bool
    {
        if ($clear) {
            Setting::put(self::key($field), null);

            return true;
        }
        $value = $value === null ? null : trim($value);
        if (self::isSecret($field)) {
            if ($value === null || $value === '') {
                return false; // unchanged
            }
            Setting::put(self::key($field), Crypt::encryptString($value));

            return true;
        }
        Setting::put(self::key($field), $value === '' ? null : $value);

        return true;
    }

    /** What the admin page shows: values (secrets masked) and where each comes from. */
    public static function describe(): array
    {
        $out = [];
        foreach (self::FIELDS as $section => $fields) {
            foreach ($fields as $field => [$path, $env, $label, $secret]) {
                $stored = self::stored($field);
                $effective = config($path);
                $effective = is_array($effective) ? implode(',', $effective) : (is_bool($effective) ? ($effective ? '1' : '0') : $effective);
                $out[$section][$field] = [
                    'label' => $label,
                    'secret' => $secret,
                    // 'admin' = saved on this page; 'server' = from .env or the built-in default.
                    'source' => $stored !== null ? 'admin' : 'server',
                    'env' => $env,
                    'value' => $secret ? null : ($stored ?? ($effective === null ? '' : (string) $effective)),
                    'is_set' => filled($effective),
                    'hint' => $secret && filled($effective) ? '••••'.Str::substr((string) $effective, -4) : null,
                ];
            }
        }

        return $out;
    }

    /** Checks the Twilio credentials without sending anything (reads the account). */
    public static function checkTwilio(): array
    {
        $c = config('services.sms.twilio');
        if (empty($c['sid']) || empty($c['token'])) {
            return ['ok' => false, 'message' => 'Enter the Account SID and Auth token.'];
        }
        if (empty($c['messaging_service_sid']) && empty($c['from'])) {
            return ['ok' => false, 'message' => 'Enter a Messaging Service SID or a From number.'];
        }
        try {
            $r = Http::timeout(10)->withBasicAuth($c['sid'], $c['token'])->get("https://api.twilio.com/2010-04-01/Accounts/{$c['sid']}.json");
            if ($r->successful()) {
                return ['ok' => true, 'message' => 'Connected to Twilio account “'.$r->json('friendly_name').'” ('.$r->json('status').', '.$r->json('type').').'];
            }

            return ['ok' => false, 'message' => $r->status() === 401 ? 'Twilio rejected the Account SID or Auth token.' : 'Twilio returned an error ('.$r->status().').'];
        } catch (Throwable) {
            return ['ok' => false, 'message' => 'Could not reach Twilio from this server.'];
        }
    }

    /** Uploads and deletes a tiny test file in the R2 bucket. */
    public static function checkR2(): array
    {
        $missing = collect(['key' => 'Access Key ID', 'secret' => 'Secret Access Key', 'bucket' => 'Bucket name', 'endpoint' => 'S3 endpoint', 'url' => 'Public URL'])
            ->filter(fn ($l, $k) => ! config("filesystems.disks.r2.{$k}"));
        if ($missing->isNotEmpty()) {
            return ['ok' => false, 'message' => 'Fill in: '.$missing->implode(', ').'.'];
        }
        try {
            $probe = 'health-check/'.Str::random(12).'.txt';
            Storage::disk('r2')->put($probe, 'ok');
            Storage::disk('r2')->delete($probe);

            return ['ok' => true, 'message' => 'Upload to the bucket worked.'];
        } catch (Throwable $e) {
            $m = $e->getMessage();

            return ['ok' => false, 'message' => match (true) {
                str_contains($m, 'NoSuchBucket') => 'The bucket name does not exist on this account.',
                str_contains($m, 'AccessDenied') || str_contains($m, 'SignatureDoesNotMatch') || str_contains($m, 'InvalidAccessKeyId') || str_contains($m, '403') => 'Cloudflare refused (Access Denied). Use an R2 API token with Object Read & Write on this bucket and no IP filter.',
                default => 'Could not reach the bucket. Check the S3 endpoint (https://<account-id>.r2.cloudflarestorage.com).',
            }];
        }
    }
}
