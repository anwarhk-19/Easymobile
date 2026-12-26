<?php

namespace Database\Seeders;

use App\Services\StoreReset;
use Illuminate\Database\Seeder;

/**
 * Deletes every shop except the Cellular Shop — with their products, orders, enquiries, settlements,
 * reviews and photos — and those shops' owner accounts.
 *
 * Kept: the Cellular Shop (created if missing) with its products and photos, customers, technicians,
 * admin and support logins, categories, brands and settings.
 *
 *   php artisan db:seed --class=KeepOnlyCellularShopSeeder --force
 */
class KeepOnlyCellularShopSeeder extends Seeder
{
    public function run(): void
    {
        $r = app(StoreReset::class)->keepOnlyCellularShop();

        $this->command?->info("Removed {$r['shops_removed']} shop(s), {$r['products_removed']} product(s), {$r['orders_removed']} order(s) and {$r['owners_removed']} owner account(s).");
        $this->command?->info("Cellular Shop has {$r['cellular_products']} products.");
    }
}
