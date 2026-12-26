<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AppReleaseTest extends TestCase
{
    private function fakeApk(string $name = 'app-release.apk'): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'apk');
        $zip = new \ZipArchive;
        $zip->open($path, \ZipArchive::OVERWRITE);
        $zip->addFromString('AndroidManifest.xml', 'manifest');
        $zip->addFromString('classes.dex', str_repeat('x', 1000));
        $zip->close();

        return new UploadedFile($path, $name, 'application/vnd.android.package-archive', null, true);
    }

    public function test_admin_publishes_an_apk_and_anyone_can_download_it(): void
    {
        Storage::fake('local');
        $this->getJson('/api/v1/app/android')->assertOk()->assertJsonPath('available', false);
        $this->get('/api/v1/app/android/download')->assertNotFound();

        $this->actingAsUser($this->admin())->post('/api/v1/admin/app-release', ['apk' => $this->fakeApk(), 'version' => '1.0.0', 'version_code' => 1, 'notes' => 'First release'], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonPath('release.version', '1.0.0');

        $this->app['auth']->forgetGuards();
        $this->getJson('/api/v1/app/android')->assertOk()->assertJsonPath('available', true)->assertJsonPath('notes', 'First release')
            ->assertJsonPath('file_name', 'bhatkal-mobile-hub-1.0.0.apk');
        $res = $this->get('/api/v1/app/android/download')->assertOk();
        $this->assertSame('application/vnd.android.package-archive', $res->headers->get('Content-Type'));
        $this->assertStringContainsString('bhatkal-mobile-hub-1.0.0.apk', $res->headers->get('Content-Disposition'));

        // A new version replaces the old file.
        $this->actingAsUser($this->admin())->post('/api/v1/admin/app-release', ['apk' => $this->fakeApk(), 'version' => '1.1'], ['Accept' => 'application/json'])->assertCreated();
        Storage::disk('local')->assertMissing('app-releases/bhatkal-mobile-hub-1.0.0.apk');
        Storage::disk('local')->assertExists('app-releases/bhatkal-mobile-hub-1.1.apk');
        $this->getJson('/api/v1/admin/app-release')->assertJsonPath('downloads', 1);

        $this->deleteJson('/api/v1/admin/app-release')->assertOk();
        $this->getJson('/api/v1/app/android')->assertJsonPath('available', false);
    }

    public function test_rejects_files_that_are_not_apks_and_non_admins(): void
    {
        Storage::fake('local');
        $this->actingAsUser($this->admin())->post('/api/v1/admin/app-release', ['apk' => UploadedFile::fake()->create('evil.apk', 10, 'text/plain'), 'version' => '1.0'], ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonValidationErrors('apk');
        $this->post('/api/v1/admin/app-release', ['apk' => $this->fakeApk('app.zip'), 'version' => '1.0'], ['Accept' => 'application/json'])->assertStatus(422);
        $this->post('/api/v1/admin/app-release', ['apk' => $this->fakeApk(), 'version' => 'v1 beta'], ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('version');
        $this->actingAsUser(User::factory()->staff('support')->create())->post('/api/v1/admin/app-release', ['apk' => $this->fakeApk(), 'version' => '1.0'], ['Accept' => 'application/json'])->assertForbidden();
    }
}
