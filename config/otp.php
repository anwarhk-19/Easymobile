<?php

return [
    'length' => 6,
    // Customers, shops and technicians sign in with an email code. Mobile-number sign-in is off unless enabled
    // here or in Admin → Integrations → Login methods (needs an SMS provider such as Twilio).
    'phone_login' => (bool) env('PHONE_LOGIN_ENABLED', false),
    'ttl_seconds' => (int) env('OTP_TTL_SECONDS', 300),
    'max_attempts' => 5,
    'resend_cooldown_seconds' => (int) env('OTP_RESEND_COOLDOWN', 30),
    'max_sends_per_phone' => (int) env('OTP_MAX_SENDS_PER_PHONE', 5),
    'max_sends_per_ip' => (int) env('OTP_MAX_SENDS_PER_IP', 20),
    'send_window_seconds' => 3600,
    // Only ever true in local development; returns the OTP in the API response so the app can be tried without an SMS gateway.
    'expose_code' => (bool) env('OTP_EXPOSE_CODE', false) && env('APP_ENV') !== 'production',

    /*
     * Test ("master") OTP for trying the live site before an SMS gateway is connected.
     * Default 998001. Set OTP_TEST_CODE=off to disable it, or another 6-digit code to change it. It is accepted ONLY for the phone numbers in
     * OTP_TEST_PHONES (comma-separated). Default: the demo accounts from SampleMarketplaceSeeder.
     * OTP_TEST_PHONES=* allows every number — anyone who knows the code could then sign in as any user,
     * so use * only briefly. Remove OTP_TEST_CODE before real customers use the site.
     */
    'test_code' => preg_match('/^\d{6}$/', (string) (env('OTP_TEST_CODE') ?: '998001')) ? (string) (env('OTP_TEST_CODE') ?: '998001') : null,
    // Testing phase: '*' = any number. Before launch set OTP_TEST_CODE=off (or list specific numbers here).
    'test_phones' => array_values(array_filter(array_map('trim', explode(',', (string) env('OTP_TEST_PHONES', '*'))))),
];
