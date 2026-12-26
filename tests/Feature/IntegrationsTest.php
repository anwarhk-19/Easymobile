<?php

namespace Tests\Feature;

use App\Models\AdminActivityLog;
use App\Models\Setting;
use App\Models\User;
use App\Support\Integrations;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class IntegrationsTest extends TestCase
{
    public function test_admin_saves_twilio_settings_secrets_are_encrypted_and_masked(): void
    {
        $admin = $this->admin();
        $sid = 'AC'.str_repeat('a1', 16);
        $this->actingAsUser($admin)->putJson('/api/v1/admin/integrations/sms', ['sms_driver' => 'twilio', 'twilio_sid' => $sid, 'twilio_token' => 'super-secret-token-9876', 'twilio_from' => '+15551234567'])
            ->assertOk()->assertJsonPath('integrations.sms.twilio_token.hint', '••••9876')->assertJsonPath('integrations.sms.twilio_token.value', null)
            ->assertJsonPath('integrations.sms.sms_driver.source', 'admin');

        $raw = Setting::where('key', 'integration.twilio_token')->value('value');
        $this->assertStringNotContainsString('super-secret-token-9876', $raw);
        $this->assertSame('twilio', config('services.sms.driver'));
        $this->assertSame('super-secret-token-9876', config('services.sms.twilio.token'));
        $this->assertStringNotContainsString('super-secret', $this->getJson('/api/v1/admin/integrations')->getContent());

        // Saving again with an empty secret keeps the stored one.
        $this->putJson('/api/v1/admin/integrations/sms', ['twilio_token' => ''])->assertOk();
        $this->assertSame('super-secret-token-9876', Integrations::stored('twilio_token'));
        $this->assertDatabaseHas('admin_activity_logs', ['action' => 'integrations.updated']);
        $this->assertStringNotContainsString('super-secret', json_encode(AdminActivityLog::pluck('properties')));
    }

    public function test_settings_are_applied_on_each_request_and_clear_falls_back(): void
    {
        $this->actingAsUser($this->admin())->putJson('/api/v1/admin/integrations/otp', ['otp_test_code' => 'off'])->assertOk();
        Integrations::apply();
        $this->assertNull(config('otp.test_code'));
        $this->putJson('/api/v1/admin/integrations/otp', ['otp_test_code' => '123456', 'otp_test_phones' => '9811111111, 9822222222'])->assertOk();
        $this->assertSame(['9811111111', '9822222222'], config('otp.test_phones'));
        $this->putJson('/api/v1/admin/integrations/otp', ['clear' => ['otp_test_code']])->assertOk();
        $this->assertNull(Integrations::stored('otp_test_code'));
    }

    public function test_validation_and_admin_only(): void
    {
        $this->actingAsUser($this->admin())->putJson('/api/v1/admin/integrations/sms', ['twilio_sid' => 'bad'])->assertStatus(422)->assertJsonValidationErrors('twilio_sid');
        $this->putJson('/api/v1/admin/integrations/storage', ['r2_endpoint' => 'https://abc.r2.cloudflarestorage.com/mobihub'])->assertStatus(422)->assertJsonValidationErrors('r2_endpoint');
        $this->actingAsUser(User::factory()->staff('support')->create())->getJson('/api/v1/admin/integrations')->assertForbidden();
        $this->actingAsUser($this->customer())->getJson('/api/v1/admin/integrations')->assertForbidden();
    }

    public function test_send_test_sms_through_twilio(): void
    {
        Http::fake(['api.twilio.com/*' => Http::response(['sid' => 'SM1', 'status' => 'queued'], 201)]);
        $this->actingAsUser($this->admin())->putJson('/api/v1/admin/integrations/sms', ['sms_driver' => 'twilio', 'twilio_sid' => 'AC'.str_repeat('b2', 16), 'twilio_token' => 'tok', 'twilio_messaging_service_sid' => 'MG'.str_repeat('c3', 16)])->assertOk();
        $this->postJson('/api/v1/admin/integrations/sms/test', ['phone' => '9876543210'])->assertOk()->assertJsonPath('ok', true);
        Http::assertSent(fn ($r) => str_contains($r->url(), '/Messages.json') && $r['To'] === '+919876543210' && isset($r['MessagingServiceSid']));
    }

    public function test_twilio_errors_are_explained_and_otp_send_fails_gracefully(): void
    {
        Http::fake(['api.twilio.com/*' => Http::response(['code' => 21608, 'message' => 'unverified'], 400)]);
        config(['services.sms.driver' => 'twilio', 'services.sms.twilio' => ['sid' => 'AC1', 'token' => 't', 'from' => '+15551234567', 'messaging_service_sid' => null]]);
        $this->postJson('/api/v1/auth/otp/send', ['phone' => '9876543210'])->assertStatus(422)->assertJsonFragment(['We couldn’t send the OTP SMS right now. Twilio trial accounts can only send to verified numbers. Verify this number in Twilio or upgrade the account.']);
    }

    public function test_storage_test_reports_missing_fields(): void
    {
        $this->actingAsUser($this->admin())->postJson('/api/v1/admin/integrations/storage/test')->assertOk()->assertJsonPath('ok', false);
        Storage::fake('r2');
        config(['filesystems.disks.r2.key' => 'k', 'filesystems.disks.r2.secret' => 's', 'filesystems.disks.r2.bucket' => 'b', 'filesystems.disks.r2.endpoint' => 'https://x', 'filesystems.disks.r2.url' => 'https://pub']);
        $this->postJson('/api/v1/admin/integrations/storage/test')->assertOk()->assertJsonPath('ok', true);
    }
}
