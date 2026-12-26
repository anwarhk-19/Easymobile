<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\AuditLogger;
use App\Services\Sms\SmsSender;
use App\Support\Integrations;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;

/** Admin → Integrations: Twilio SMS, Cloudflare R2 photo storage and the test OTP. */
class IntegrationController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json(['integrations' => Integrations::describe()]);
    }

    public function update(Request $request, string $section): JsonResponse
    {
        abort_unless(isset(Integrations::FIELDS[$section]), 404);
        $rules = [
            'sms' => [
                'sms_driver' => ['nullable', Rule::in(['log', 'twilio'])],
                'twilio_sid' => ['nullable', 'regex:/^AC[0-9a-fA-F]{32}$/'],
                'twilio_token' => ['nullable', 'string', 'max:100'],
                'twilio_messaging_service_sid' => ['nullable', 'regex:/^MG[0-9a-fA-F]{32}$/'],
                'twilio_from' => ['nullable', 'string', 'max:20', 'regex:/^(\+\d{8,15}|[A-Za-z0-9]{3,11})$/'],
            ],
            'storage' => [
                'media_disk' => ['nullable', Rule::in(['public', 'r2'])],
                'r2_key' => ['nullable', 'string', 'max:128'],
                'r2_secret' => ['nullable', 'string', 'max:256'],
                'r2_bucket' => ['nullable', 'string', 'max:63', 'regex:/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/'],
                'r2_endpoint' => ['nullable', 'url:https', 'max:200', 'not_regex:/\.r2\.cloudflarestorage\.com\/./'],
                'r2_public_url' => ['nullable', 'url:https', 'max:200'],
            ],
            'mail' => [
                'mail_mailer' => ['nullable', Rule::in(['log', 'smtp'])],
                'mail_host' => ['nullable', 'string', 'max:150', 'regex:/^[A-Za-z0-9.-]+$/'],
                'mail_port' => ['nullable', 'integer', 'between:1,65535'],
                'mail_scheme' => ['nullable', Rule::in(['smtps', 'smtp'])],
                'mail_username' => ['nullable', 'string', 'max:150'],
                'mail_password' => ['nullable', 'string', 'max:200'],
                'mail_from_address' => ['nullable', 'email', 'max:150'],
                'mail_from_name' => ['nullable', 'string', 'max:80'],
            ],
            'login' => [
                'phone_login' => ['nullable', Rule::in(['0', '1'])],
            ],
            'otp' => [
                'otp_test_code' => ['nullable', 'regex:/^(\d{6}|off)$/'],
                'otp_test_phones' => ['nullable', 'string', 'max:2000', 'regex:/^(\*|[6-9]\d{9}(\s*,\s*[6-9]\d{9})*)$/'],
            ],
        ][$section];
        $data = $request->validate($rules + ['clear' => ['nullable', 'array'], 'clear.*' => ['string']], [
            'twilio_sid.regex' => 'The Account SID starts with AC followed by 32 characters.',
            'twilio_messaging_service_sid.regex' => 'The Messaging Service SID starts with MG followed by 32 characters.',
            'twilio_from.regex' => 'Use a number like +15551234567, or an approved sender ID (3–11 letters/digits).',
            'r2_bucket.regex' => 'Use the bucket name only, e.g. mobihub.',
            'r2_endpoint.not_regex' => 'Enter the endpoint without the bucket name at the end.',
            'otp_test_code.regex' => 'Enter 6 digits, or “off” to turn the test OTP off.',
            'otp_test_phones.regex' => 'Enter * for every number, or 10-digit numbers separated by commas.',
        ]);

        $changed = [];
        foreach (array_keys(Integrations::FIELDS[$section]) as $field) {
            $clear = in_array($field, $data['clear'] ?? [], true);
            if (! $clear && ! array_key_exists($field, $data)) {
                continue;
            }
            if (Integrations::save($field, isset($data[$field]) ? (string) $data[$field] : null, $clear)) {
                $changed[] = $field;
            }
        }
        Integrations::apply();
        // Field names only — never the values.
        AuditLogger::log('integrations.updated', null, "Updated {$section} integration settings", ['fields' => $changed]);

        return response()->json(['message' => 'Saved.', 'integrations' => Integrations::describe()]);
    }

    public function test(Request $request, string $section, SmsSender $sms): JsonResponse
    {
        return match ($section) {
            'sms' => $this->testSms($request, $sms),
            'storage' => response()->json(Integrations::checkR2()),
            'mail' => $this->testMail($request),
            default => abort(404),
        };
    }

    private function testMail(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email', 'max:150']]);
        if (in_array(config('mail.default'), ['log', 'array'], true)) {
            return response()->json(['ok' => false, 'message' => 'Email sending is set to “Log only”. Choose SMTP and save first.']);
        }
        try {
            Mail::raw('Test email from '.config('app.name').': email sending is working.', fn ($m) => $m->to($data['email'])->subject(config('app.name').' test email'));
            AuditLogger::log('integrations.test_mail', null, 'Sent a test email');

            return response()->json(['ok' => true, 'message' => "Test email sent to {$data['email']}. Check the inbox (and spam folder)."]);
        } catch (\Throwable $e) {
            $m = $e->getMessage();

            return response()->json(['ok' => false, 'message' => match (true) {
                str_contains($m, '535') || str_contains($m, 'uthentication') => 'The SMTP username or password was rejected.',
                str_contains($m, 'Connection could not be established') || str_contains($m, 'timed out') => 'Could not connect to the SMTP server. Check the host and port (Hostinger: smtp.hostinger.com, port 465, SSL).',
                default => 'The email could not be sent. Check the SMTP settings.',
            }]);
        }
    }

    private function testSms(Request $request, SmsSender $sms): JsonResponse
    {
        $request->validate(['phone' => ['nullable', 'string', 'max:20']]);
        if (! $request->filled('phone')) {
            return response()->json(config('services.sms.driver') === 'twilio' ? Integrations::checkTwilio()
                : ['ok' => false, 'message' => 'The SMS provider is set to “Log only”. Choose Twilio and save first.']);
        }
        $phone = Phone::normalize($request->input('phone'));
        if (! $phone) {
            return response()->json(['ok' => false, 'message' => 'Enter a valid 10-digit mobile number.'], 422);
        }
        try {
            $sms->send($phone, 'Test message from '.config('app.name').': SMS is working.');
            AuditLogger::log('integrations.test_sms', null, 'Sent a test SMS', ['to' => Phone::mask($phone)]);

            return response()->json(['ok' => true, 'message' => config('services.sms.driver') === 'twilio'
                ? 'Test SMS sent to +91 '.$phone.'. It should arrive within a minute.'
                : 'Provider is “Log only”: the message was written to the log, not sent.']);
        } catch (\Throwable $e) {
            return response()->json(['ok' => false, 'message' => $e instanceof \RuntimeException ? $e->getMessage() : 'The SMS could not be sent.']);
        }
    }
}
