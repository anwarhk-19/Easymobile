<?php

namespace Tests\Feature;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ImageLinkDownloadTest extends TestCase
{
    private function save($shop, $product, array $urls)
    {
        return $this->actingAsUser($shop->merchant)->postJson("/api/v1/merchant/products/{$product->id}", [
            'name' => $product->name, 'category_id' => $product->category_id, 'sku' => $product->sku, 'price' => 1500,
            'stock_quantity' => 5, 'availability' => 'in_stock', 'image_urls' => $urls,
        ]);
    }

    public function test_pasted_link_is_downloaded_and_stored(): void
    {
        Storage::fake('public');
        $png = UploadedFile::fake()->image('x.png', 50, 50)->getContent();
        Http::fake(['*' => Http::response($png, 200, ['Content-Type' => 'image/png'])]);
        $shop = $this->shop();
        $p = $this->product($shop);

        $res = $this->save($shop, $p, ['https://93.184.215.14/phone.png'])->assertOk()->assertJsonPath('image_warnings', []);
        $path = $p->images()->first()->path;
        $this->assertStringStartsWith("products/{$p->id}/", $path);
        $this->assertStringEndsWith('.png', $path);
        Storage::disk('public')->assertExists($path);
        $this->assertStringNotContainsString('93.184.215.14', $res->json('product.images.0.url'));
    }

    public function test_downloaded_link_goes_to_r2_when_enabled(): void
    {
        config(['filesystems.media' => 'r2']);
        Storage::fake('r2', ['url' => 'https://pub-test.r2.dev']);
        Http::fake(['*' => Http::response(UploadedFile::fake()->image('x.jpg')->getContent(), 200)]);
        $shop = $this->shop();
        $p = $this->product($shop);
        $this->save($shop, $p, ['https://93.184.215.14/phone.jpg'])->assertOk();
        $this->assertStringStartsWith('https://pub-test.r2.dev/products/', $p->images()->first()->path);
    }

    public function test_non_image_or_too_large_keeps_the_link_with_a_warning(): void
    {
        Storage::fake('public');
        Http::fake([
            '93.184.215.14/page' => Http::response('<html>not an image</html>', 200, ['Content-Type' => 'text/html']),
            '93.184.215.14/huge.jpg' => Http::response(str_repeat('x', 10), 200, ['Content-Length' => (string) (6 * 1024 * 1024)]),
        ]);
        $shop = $this->shop();
        $p = $this->product($shop);
        $res = $this->save($shop, $p, ['https://93.184.215.14/page', 'https://93.184.215.14/huge.jpg'])->assertOk();
        $this->assertCount(2, $res->json('image_warnings'));
        $this->assertStringContainsString('not a JPG, PNG, WEBP or GIF', $res->json('image_warnings.0'));
        $this->assertSame(['https://93.184.215.14/page', 'https://93.184.215.14/huge.jpg'], $p->images()->orderBy('sort_order')->pluck('path')->all());
        $this->assertEmpty(Storage::disk('public')->allFiles());
    }

    public function test_internal_addresses_are_refused_and_never_stored(): void
    {
        Http::fake();
        $shop = $this->shop();
        $p = $this->product($shop);
        $res = $this->save($shop, $p, ['https://127.0.0.1/a.jpg', 'https://10.0.0.5/b.jpg', 'https://169.254.169.254/latest/meta-data'])->assertOk();
        $this->assertCount(3, $res->json('image_warnings'));
        $this->assertSame(0, $p->images()->count());
        Http::assertNothingSent();
    }
}
