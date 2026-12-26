<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

/**
 * Store data for a new installation: the single Cellular Shop with its full phone, cover and accessory
 * catalogue. (Earlier versions added several demo shops, customers and technicians; those were removed.)
 */
class SampleMarketplaceSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(CellularShopSeeder::class);
    }
}
