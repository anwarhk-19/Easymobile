<?php

namespace Tests\Feature;

use App\Models\Category;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class R2StorageTest extends TestCase
{
    public function test_uploads_go_to_r2_and_store_the_public_url_when_enabled(): void
    {
        config(['filesystems.media' => 'r2']);
        Storage::fake('r2', ['url' => 'https://pub-test.r2.dev']);
        Storage::fake('public');
        $shop = $this->shop();

        $res = $this->actingAsUser($shop->merchant)->post('/api/v1/merchant/products', [
            'name' => 'Clear Cover', 'category_id' => Category::where('slug', 'mobile-covers')->value('id'), 'sku' => 'R2-1',
            'price' => 299, 'stock_quantity' => 3, 'availability' => 'in_stock', 'images' => [UploadedFile::fake()->image('c.jpg')],
        ])->assertCreated();

        $url = $res->json('product.images.0.url');
        $this->assertStringStartsWith('https://pub-test.r2.dev/products/', $url);
        Storage::disk('r2')->assertExists(str_replace('https://pub-test.r2.dev/', '', $url));
        $this->assertEmpty(Storage::disk('public')->allFiles());
    }

    public function test_default_keeps_images_on_this_server(): void
    {
        Storage::fake('public');
        $shop = $this->shop();
        $res = $this->actingAsUser($shop->merchant)->post('/api/v1/merchant/products', [
            'name' => 'Clear Cover', 'category_id' => Category::where('slug', 'mobile-covers')->value('id'), 'sku' => 'L-1',
            'price' => 299, 'stock_quantity' => 3, 'availability' => 'in_stock', 'images' => [UploadedFile::fake()->image('c.jpg')],
        ])->assertCreated();
        $this->assertCount(1, Storage::disk('public')->allFiles());
        $this->assertStringNotContainsString('r2.dev', $res->json('product.images.0.url'));
    }

    public function test_status_page_reports_missing_r2_settings_without_revealing_keys(): void
    {
        config(['filesystems.media' => 'r2', 'filesystems.disks.r2.key' => 'secret-key-id', 'filesystems.disks.r2.secret' => null, 'filesystems.disks.r2.bucket' => null]);
        $this->get('/status')->assertSee('Cloudflare R2 settings complete')->assertSee('R2_SECRET_ACCESS_KEY')->assertDontSee('secret-key-id');
    }

    public function test_when_r2_refuses_the_photo_is_saved_on_this_server_and_logged(): void
    {
        config(['filesystems.media' => 'r2', 'filesystems.disks.r2' => ['driver' => 's3', 'key' => 'k', 'secret' => 's', 'region' => 'auto', 'bucket' => 'b',
            'endpoint' => 'http://127.0.0.1:1', 'url' => 'https://pub-test.r2.dev', 'use_path_style_endpoint' => true, 'throw' => true,
            'http' => ['connect_timeout' => 1, 'timeout' => 2], 'retries' => 0]]);
        Storage::fake('public');
        Log::spy();
        $shop = $this->shop();
        $res = $this->actingAsUser($shop->merchant)->post('/api/v1/merchant/products', [
            'name' => 'Clear Cover', 'category_id' => Category::where('slug', 'mobile-covers')->value('id'), 'sku' => 'F-1',
            'price' => 299, 'stock_quantity' => 3, 'availability' => 'in_stock', 'images' => [UploadedFile::fake()->image('c.jpg')],
        ])->assertCreated();
        $this->assertCount(1, Storage::disk('public')->allFiles());
        $this->assertStringNotContainsString('r2.dev', $res->json('product.images.0.url'));
        Log::shouldHaveReceived('error')->withArgs(fn ($m) => str_contains($m, 'Upload to r2 failed'));
    }
}
