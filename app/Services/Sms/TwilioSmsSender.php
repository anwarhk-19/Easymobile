<?php

namespace App\Services\Sms;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Sends SMS through Twilio's Messages API (no SDK needed).
 *
 * Config (.env): TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and either TWILIO_MESSAGING_SERVICE_SID (recommended)
 * or TWILIO_FROM (a Twilio number in +E.164 form, or an approved sender ID). Indian numbers get +91.
 */
class TwilioSmsSender implements SmsSender
{
    public function __construct(private array $cfg) {}

    public function send(string $phone, string $message): void
    {
        foreach (['sid', 'token'] as $k) {
            if (empty($this->cfg[$k])) {
                throw new RuntimeException('Twilio is not configured (missing TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN).');
            }
        }
        if (empty($this->cfg['messaging_service_sid']) && empty($this->cfg['from'])) {
            throw new RuntimeException('Twilio is not configured (set TWILIO_MESSAGING_SERVICE_SID or TWILIO_FROM).');
        }

        $to = str_starts_with($phone, '+') ? $phone : '+91'.preg_replace('/\D/', '', $phone);
        $payload = ['To' => $to, 'Body' => $message]
            + (! empty($this->cfg['messaging_service_sid']) ? ['MessagingServiceSid' => $this->cfg['messaging_service_sid']] : ['From' => $this->cfg['from']]);

        $res = Http::asForm()->timeout(15)->withBasicAuth($this->cfg['sid'], $this->cfg['token'])
            ->post("https://api.twilio.com/2010-04-01/Accounts/{$this->cfg['sid']}/Messages.json", $payload);

        if ($res->failed()) {
            $code = $res->json('code');
            $msg = $res->json('message') ?? 'HTTP '.$res->status();
            Log::error("Twilio SMS to {$to} failed: [{$code}] {$msg}");
            throw new RuntimeException(self::explain((int) $code, $msg));
        }
    }

    /** Plain-language reasons for the most common Twilio errors. */
    public static function explain(int $code, string $fallback): string
    {
        return match ($code) {
            20003 => 'Twilio rejected the Account SID or Auth Token.',
            21211 => 'The mobile number is not valid.',
            21408, 21612 => 'Your Twilio account is not allowed to send SMS to Indian numbers. Enable India in Twilio → Messaging → Settings → Geo permissions.',
            21606, 21659 => 'TWILIO_FROM is not a number or sender ID your Twilio account can send from.',
            21608 => 'Twilio trial accounts can only send to verified numbers. Verify this number in Twilio or upgrade the account.',
            21610 => 'This number has replied STOP and has unsubscribed from SMS.',
            30007, 30034 => 'The message was blocked by the carrier (Indian SMS needs DLT registration).',
            default => 'SMS could not be sent: '.$fallback,
        };
    }
}
