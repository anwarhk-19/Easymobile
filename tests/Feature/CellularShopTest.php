<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\PhoneModel;
use App\Models\Product;
use App\Models\Shop;
use App\Models\User;
use App\Services\OrderService;
use App\Services\StoreReset;
use Database\Seeders\CellularShopSeeder;
use Database\Seeders\PlatformSeeder;
use Tests\TestCase;

class CellularShopTest extends TestCase
{
    public function test_seeder_creates_one_shop_with_phones_covers_and_glass_for_every_model(): void
    {
        $this->seed(CellularShopSeeder::class);
        $this->assertSame(1, Shop::count());
        $shop = Shop::first();
        $this->assertSame('Cellular Shop', $shop->name);
        $this->assertSame('approved', $shop->status);

        $phones = Product::where('category_id', Category::where('slug', 'smartphones')->value('id'))->count();
        $this->assertGreaterThan(80, $phones);
        $models = collect(CellularShopSeeder::PHONES)->flatten(1)->count();
        $this->assertSame($models * 3, Product::where('name', 'like', '%Cover for%')->count()); // silicone, clear, flip
        $this->assertSame($models, Product::where('name', 'like', '9H Tempered Glass for%')->count());

        // Every phone model has a cover and a tempered glass that are linked to it.
        $s24 = PhoneModel::where('name', 'Galaxy S24')->first();
        $fits = $this->getJson('/api/v1/products?phone_model_id='.$s24->id.'&per_page=48')->json('data');
        $names = collect($fits)->pluck('name');
        $this->assertTrue($names->contains('Samsung Galaxy S24 (8GB/128GB)'));
        $this->assertTrue($names->contains('Silicone Back Cover for Samsung Galaxy S24'));
        $this->assertTrue($names->contains('9H Tempered Glass for Samsung Galaxy S24'));
        $this->assertTrue($names->contains('Samsung 25W USB-C Super Fast Charger'));
        $this->assertSame('Apple iPhone 16 (128GB)', Product::where('sku', 'PH-APP-IPHONE16-128')->value('name'));

        // Running it again updates instead of duplicating.
        $count = Product::count();
        $this->seed(CellularShopSeeder::class);
        $this->assertSame($count, Product::count());
        $this->assertSame(1, Shop::count());
    }

    public function test_reset_removes_store_data_and_keeps_staff_logins(): void
    {
        $this->seed(PlatformSeeder::class);
        $shop = $this->shop();
        $product = $this->product($shop);
        $customer = $this->customer();
        $this->technician();
        app(OrderService::class)->createRequest($customer, $shop, [['product_id' => $product->id, 'quantity' => 1]], ['fulfilment' => 'pickup']);

        $result = app(StoreReset::class)->run();

        // Only staff accounts remain, plus the Cellular Shop owner the reset creates.
        $this->assertEqualsCanonicalizing(['admin', 'support', 'merchant'], User::pluck('role')->unique()->values()->all());
        $this->assertSame(1, User::where('role', 'merchant')->count());
        $this->assertFalse(User::whereKey($customer->id)->exists());
        $this->assertSame(0, Order::count());
        $this->assertSame(1, Shop::count());
        $this->assertSame('Cellular Shop', Shop::first()->name);
        $this->assertGreaterThan(100, $result['products']);
        $this->postJson('/api/v1/auth/staff/login', ['email' => 'admin@bhatkalmobilehub.in', 'password' => 'ChangeMe@2026'])->assertOk();
    }

    public function test_admin_reset_button_requires_typing_reset(): void
    {
        $admin = $this->admin();
        $this->actingAsUser($admin)->postJson('/api/v1/admin/settings/reset-store', ['confirm' => 'reset'])->assertStatus(422);
        $this->actingAsUser($this->customer())->postJson('/api/v1/admin/settings/reset-store', ['confirm' => 'RESET'])->assertForbidden();
        $this->actingAsUser($admin)->postJson('/api/v1/admin/settings/reset-store', ['confirm' => 'RESET'])->assertOk();
        $this->assertDatabaseHas('admin_activity_logs', ['action' => 'store.reset']);
        $this->assertTrue(User::whereKey($admin->id)->exists());
    }

    public function test_merchant_can_add_product_images_by_link(): void
    {
        $shop = $this->shop();
        $p = $this->product($shop);
        $this->actingAsUser($shop->merchant)->postJson("/api/v1/merchant/products/{$p->id}", [
            'name' => $p->name, 'category_id' => $p->category_id, 'sku' => $p->sku, 'price' => 1500, 'stock_quantity' => 5, 'availability' => 'in_stock',
            'image_urls' => ['https://example.com/photo.jpg'],
        ])->assertOk()->assertJsonPath('product.images.0.url', 'https://example.com/photo.jpg');
        $this->actingAsUser($shop->merchant)->postJson("/api/v1/merchant/products/{$p->id}", [
            'name' => $p->name, 'category_id' => $p->category_id, 'sku' => $p->sku, 'price' => 1500, 'stock_quantity' => 5, 'availability' => 'in_stock',
            'image_urls' => ['javascript:alert(1)'],
        ])->assertStatus(422);
    }

    public function test_keep_only_cellular_shop_removes_other_shops_and_keeps_everything_else(): void
    {
        $this->seed(PlatformSeeder::class);
        $this->seed(CellularShopSeeder::class);
        $cellular = Shop::first();
        $own = Product::where('shop_id', $cellular->id)->first();
        $own->images()->create(['path' => 'https://pub-x.r2.dev/products/1/a.jpg', 'sort_order' => 1]);

        $other = $this->shop(['name' => 'Other Mobiles']);
        $otherProduct = $this->product($other);
        $customer = $this->customer();
        $tech = $this->technician();
        app(OrderService::class)->createRequest($customer, $other, [['product_id' => $otherProduct->id, 'quantity' => 1]], ['fulfilment' => 'pickup']);
        $count = Product::where('shop_id', $cellular->id)->count();

        $admin = User::where('role', 'admin')->first();
        $this->actingAsUser($admin)->postJson('/api/v1/admin/settings/keep-cellular-shop', ['confirm' => 'delete'])->assertStatus(422);
        $this->actingAsUser($admin)->postJson('/api/v1/admin/settings/keep-cellular-shop', ['confirm' => 'DELETE'])->assertOk()->assertJsonPath('result.shops_removed', 1);

        $this->assertSame(['Cellular Shop'], Shop::pluck('name')->all());
        $this->assertSame($count, Product::count());
        $this->assertSame(0, Order::count());
        $this->assertFalse(User::whereKey($other->merchant_id)->exists());
        $this->assertTrue(User::whereKey($customer->id)->exists());
        $this->assertTrue(User::whereKey($tech->user_id)->exists());
        $this->assertSame(1, $own->images()->count()); // Cellular Shop photos untouched
        $this->assertDatabaseHas('admin_activity_logs', ['action' => 'store.keep_cellular_shop']);
    }
}
