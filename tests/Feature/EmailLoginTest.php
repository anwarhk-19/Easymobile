<?php

namespace Tests\Feature;

use App\Mail\LoginCodeMail;
use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class EmailLoginTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['otp.test_code' => null, 'otp.expose_code' => false, 'mail.default' => 'smtp']); // real email flow
        Mail::fake();
    }

    private function sentCode(string $email): string
    {
        $code = null;
        Mail::assertSent(LoginCodeMail::class, function ($m) use ($email, &$code) {
            $code = $m->code;

            return $m->hasTo($email);
        });

        return $code;
    }

    public function test_new_user_signs_up_with_email_code_and_mobile_number(): void
    {
        $this->postJson('/api/v1/auth/otp/send', ['email' => 'Ayesha@Example.com'])->assertOk()->assertJsonPath('channel', 'email')->assertJsonPath('is_registered', false);
        $code = $this->sentCode('ayesha@example.com');

        $this->postJson('/api/v1/auth/otp/verify', ['email' => 'ayesha@example.com', 'code' => $code, 'name' => 'Ayesha'])->assertStatus(422)->assertJsonValidationErrors('mobile');
        $res = $this->postJson('/api/v1/auth/otp/verify', ['email' => 'ayesha@example.com', 'code' => $code, 'name' => 'Ayesha', 'mobile' => '98450 11122', 'role' => 'merchant'])
            ->assertOk()->assertJsonPath('user.email', 'ayesha@example.com')->assertJsonPath('user.phone', '9845011122')->assertJsonPath('user.role', 'merchant');
        $this->assertNotNull(User::where('email', 'ayesha@example.com')->value('email_verified_at'));
        $this->assertNull(User::where('email', 'ayesha@example.com')->value('phone_verified_at'));
        $this->withToken($res->json('token'))->getJson('/api/v1/auth/me')->assertOk();
    }

    public function test_existing_user_signs_in_with_email_and_wrong_code_fails(): void
    {
        User::factory()->create(['email' => 'faizan@example.com', 'phone' => '9845033344']);
        $this->postJson('/api/v1/auth/otp/send', ['email' => 'faizan@example.com'])->assertOk()->assertJsonPath('is_registered', true);
        $code = $this->sentCode('faizan@example.com');
        $this->postJson('/api/v1/auth/otp/verify', ['email' => 'faizan@example.com', 'code' => $code === '111111' ? '222222' : '111111'])->assertStatus(422)->assertJsonValidationErrors('code');
        $this->postJson('/api/v1/auth/otp/verify', ['email' => 'faizan@example.com', 'code' => $code])->assertOk()->assertJsonPath('user.phone', '9845033344');
    }

    public function test_mobile_already_used_by_another_account_is_refused_and_staff_must_use_password(): void
    {
        User::factory()->create(['phone' => '9845055566']);
        $this->postJson('/api/v1/auth/otp/send', ['email' => 'new@example.com'])->assertOk();
        $code = $this->sentCode('new@example.com');
        $this->postJson('/api/v1/auth/otp/verify', ['email' => 'new@example.com', 'code' => $code, 'name' => 'New', 'mobile' => '9845055566'])
            ->assertStatus(422)->assertJsonValidationErrors('mobile');

        $admin = $this->admin();
        $this->postJson('/api/v1/auth/otp/send', ['email' => $admin->email])->assertStatus(422)->assertJsonValidationErrors('email');
    }

    public function test_email_send_failure_is_explained(): void
    {
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('Connection could not be established'));
        $this->postJson('/api/v1/auth/otp/send', ['email' => 'x@example.com'])->assertStatus(422)->assertJsonValidationErrors('email');
    }

    public function test_test_code_works_for_email_when_no_mailer_is_configured(): void
    {
        config(['mail.default' => 'log', 'otp.test_code' => '998001', 'otp.test_phones' => ['*']]);
        User::factory()->create(['email' => 'tester@example.com']);
        $this->postJson('/api/v1/auth/otp/send', ['email' => 'tester@example.com'])->assertOk()->assertJsonPath('test_mode', true);
        Mail::assertNothingSent();
        $this->postJson('/api/v1/auth/otp/verify', ['email' => 'tester@example.com', 'code' => '998001'])->assertOk();
    }

    public function test_admin_can_configure_smtp_and_password_is_encrypted(): void
    {
        $this->actingAsUser($this->admin())->putJson('/api/v1/admin/integrations/mail', [
            'mail_mailer' => 'smtp', 'mail_host' => 'smtp.hostinger.com', 'mail_port' => 465, 'mail_scheme' => 'smtps',
            'mail_username' => 'noreply@example.com', 'mail_password' => 'mail-secret-77', 'mail_from_address' => 'noreply@example.com',
        ])->assertOk()->assertJsonPath('integrations.mail.mail_password.hint', '••••t-77');
        $this->assertSame('smtp.hostinger.com', config('mail.mailers.smtp.host'));
        $this->assertSame('mail-secret-77', config('mail.mailers.smtp.password'));
        $this->postJson('/api/v1/admin/integrations/mail/test', ['email' => 'me@example.com'])->assertOk()->assertJsonPath('ok', true);
    }
}
