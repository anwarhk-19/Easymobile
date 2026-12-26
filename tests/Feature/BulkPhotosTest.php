<?php

namespace Tests\Feature;

use App\Models\PhoneModel;
use App\Models\Product;
use App\Models\Shop;
use Database\Seeders\CellularShopSeeder;
use Database\Seeders\PhoneImagesSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BulkPhotosTest extends TestCase
{
    private function s24Phones()
    {
        $id = PhoneModel::where('name', 'Galaxy S24')->value('id');

        return Product::whereHas('category', fn ($c) => $c->where('slug', 'smartphones'))->whereHas('compatibleModels', fn ($m) => $m->whereKey($id))->get();
    }

    public function test_photos_are_matched_by_model_name_extra_suffix_and_sku(): void
    {
        Storage::fake('public');
        $this->seed(CellularShopSeeder::class);
        $merchant = Shop::first()->merchant;

        $list = $this->actingAsUser($merchant)->getJson('/api/v1/merchant/products/photos')->assertOk();
        $this->assertSame(67, $list->json('missing'));
        $this->assertContains('samsung-galaxy-s24', collect($list->json('models'))->pluck('file_name'));
        $this->assertContains('redmi-note-13-pro-plus-5g', collect($list->json('models'))->pluck('file_name'));

        $res = $this->actingAsUser($merchant)->post('/api/v1/merchant/products/photos', ['photos' => [
            UploadedFile::fake()->image('samsung-galaxy-s24.jpg'),
            UploadedFile::fake()->image('Galaxy S24 (2).png'),
            UploadedFile::fake()->image('redmi-note-13-pro-plus-5g.jpg'),
            UploadedFile::fake()->image('PH-APP-IPHONE16-128.jpg'),
            UploadedFile::fake()->image('holiday-photo.jpg'),
        ]])->assertOk();

        $this->assertSame(['holiday-photo.jpg'], $res->json('unmatched'));
        $this->assertCount(4, $res->json('matched'));
        foreach ($this->s24Phones() as $p) {
            $this->assertSame(2, $p->images()->count(), $p->name);
        }
        // Covers and glass for that model are not given the phone photo.
        $this->assertSame(0, Product::where('name', 'like', '%Cover for Samsung Galaxy S24')->first()->images()->count());
        $this->assertSame(1, Product::where('sku', 'PH-APP-IPHONE16-128')->first()->images()->count());
        $this->assertSame(0, Product::where('sku', 'PH-APP-IPHONE16-256')->first()->images()->count());
        $this->assertSame(1, Product::where('name', 'Redmi Note 13 Pro+ 5G (8GB/256GB)')->first()->images()->count());
        $this->assertSame(0, Product::where('name', 'Redmi Note 13 Pro 5G (8GB/128GB)')->first()->images()->count());

        // Replace mode swaps the photos instead of adding.
        $this->actingAsUser($merchant)->post('/api/v1/merchant/products/photos', ['replace' => true, 'photos' => [UploadedFile::fake()->image('samsung-galaxy-s24.jpg')]])->assertOk();
        foreach ($this->s24Phones() as $p) {
            $this->assertSame(1, $p->images()->count());
        }
    }

    public function test_other_merchants_products_are_never_matched(): void
    {
        Storage::fake('public');
        $this->seed(CellularShopSeeder::class);
        $other = $this->shop();
        $this->actingAsUser($other->merchant)->post('/api/v1/merchant/products/photos', ['photos' => [UploadedFile::fake()->image('samsung-galaxy-s24.jpg')]])
            ->assertOk()->assertJsonPath('unmatched.0', 'samsung-galaxy-s24.jpg');
        $this->assertSame(0, $this->s24Phones()->sum(fn ($p) => $p->images()->count()));
    }

    public function test_seeder_attaches_photos_from_the_server_folder_and_moves_them_to_done(): void
    {
        Storage::fake('public');
        $this->seed(CellularShopSeeder::class);
        $dir = storage_path('app/phone-images');
        File::ensureDirectoryExists($dir);
        File::put($dir.'/samsung-galaxy-s24.jpg', UploadedFile::fake()->image('x.jpg')->getContent());
        File::put($dir.'/unknown-phone.jpg', UploadedFile::fake()->image('y.jpg')->getContent());
        try {
            $this->seed(PhoneImagesSeeder::class);
            $this->assertTrue($this->s24Phones()->every(fn ($p) => $p->images()->count() === 1));
            $this->assertFileExists($dir.'/done/samsung-galaxy-s24.jpg');
            $this->assertFileExists($dir.'/unknown-phone.jpg');
            $this->seed(PhoneImagesSeeder::class); // re-run: no duplicates
            $this->assertTrue($this->s24Phones()->every(fn ($p) => $p->images()->count() === 1));
        } finally {
            File::deleteDirectory($dir);
        }
    }
}
