<?php

namespace Database\Seeders;

use App\Models\Area;
use App\Models\Brand;
use App\Models\Category;
use App\Models\PhoneModel;
use App\Models\Product;
use App\Models\Shop;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * One shop — "Cellular Shop" — with a full catalogue: phones from every major brand (each RAM/storage
 * variant as its own product) plus a silicone cover, a clear cover, a flip cover and a tempered glass
 * for every phone model.
 *
 * Safe to run again: products are matched by SKU and updated, never duplicated.
 *   php artisan db:seed --class=CellularShopSeeder --force
 *
 * Prices are sample street prices in ₹ (MRP, offer price). Update them in the merchant portal.
 * Photos are not included — upload them or paste image links in Products → Edit.
 */
class CellularShopSeeder extends Seeder
{
    public const MERCHANT_PHONE = '9845000101';

    public const MERCHANT_EMAIL = 'cellularshop@bhatkalmobilehub.in';

    public const SHOP = [
        'name' => 'Cellular Shop',
        'owner_name' => 'Cellular Shop Owner',
        'phone' => self::MERCHANT_PHONE,
        'area' => 'Main Road',
        'address' => 'Main Road, Bhatkal, Karnataka 581320',
        'opens_at' => '09:30',
        'closes_at' => '21:30',
        'delivery_fee' => 30,
    ];

    /**
     * brand => [model => [release year, [[variant, MRP, offer price, stock], …]]]
     * A variant of '' means the phone is sold in one configuration.
     */
    public const PHONES = [
        'Samsung' => [
            'Galaxy S24 Ultra' => [2024, [['12GB/256GB', 131999, 109999, 2], ['12GB/512GB', 144999, 121999, 1]]],
            'Galaxy S24' => [2024, [['8GB/128GB', 74999, 59999, 3], ['8GB/256GB', 79999, 64999, 2]]],
            'Galaxy S23 FE' => [2023, [['8GB/128GB', 59999, 32999, 3], ['8GB/256GB', 64999, 36999, 2]]],
            'Galaxy Z Flip6' => [2024, [['12GB/256GB', 109999, 89999, 1]]],
            'Galaxy Z Fold6' => [2024, [['12GB/256GB', 164999, 144999, 1]]],
            'Galaxy A55 5G' => [2024, [['8GB/128GB', 39999, 34999, 4], ['8GB/256GB', 42999, 37999, 3]]],
            'Galaxy A35 5G' => [2024, [['8GB/128GB', 33999, 28999, 5], ['8GB/256GB', 36999, 31999, 3]]],
            'Galaxy A25 5G' => [2023, [['6GB/128GB', 26999, 19999, 4], ['8GB/128GB', 29999, 21999, 3]]],
            'Galaxy A15 5G' => [2023, [['6GB/128GB', 22999, 16499, 6], ['8GB/128GB', 24999, 17999, 4]]],
            'Galaxy A05s' => [2023, [['4GB/64GB', 13999, 9999, 6], ['6GB/128GB', 15999, 11499, 4]]],
            'Galaxy M35 5G' => [2024, [['6GB/128GB', 24499, 17999, 4], ['8GB/256GB', 28999, 21999, 2]]],
            'Galaxy M15 5G' => [2024, [['4GB/128GB', 16999, 12999, 5], ['6GB/128GB', 18999, 13999, 3]]],
            'Galaxy F15 5G' => [2024, [['4GB/128GB', 16999, 12999, 4]]],
        ],
        'Apple' => [
            'iPhone 16 Pro Max' => [2024, [['256GB', 144900, 139900, 1], ['512GB', 164900, 159900, 1]]],
            'iPhone 16 Pro' => [2024, [['128GB', 119900, 114900, 1], ['256GB', 129900, 124900, 1]]],
            'iPhone 16 Plus' => [2024, [['128GB', 89900, 84900, 1]]],
            'iPhone 16' => [2024, [['128GB', 79900, 74900, 3], ['256GB', 89900, 84900, 2]]],
            'iPhone 15' => [2023, [['128GB', 69900, 64900, 3], ['256GB', 79900, 74900, 1]]],
            'iPhone 14' => [2022, [['128GB', 59900, 54900, 2]]],
            'iPhone 13' => [2021, [['128GB', 49900, 45900, 2]]],
        ],
        'Xiaomi' => [
            'Redmi Note 13 Pro+ 5G' => [2024, [['8GB/256GB', 33999, 29999, 3], ['12GB/256GB', 35999, 31999, 2]]],
            'Redmi Note 13 Pro 5G' => [2024, [['8GB/128GB', 26999, 22999, 4], ['8GB/256GB', 28999, 24999, 3]]],
            'Redmi Note 13 5G' => [2024, [['6GB/128GB', 19999, 16999, 5], ['8GB/256GB', 22999, 19999, 4]]],
            'Redmi 13 5G' => [2024, [['6GB/128GB', 15999, 13499, 5], ['8GB/128GB', 16999, 14499, 3]]],
            'Redmi 13C' => [2023, [['4GB/128GB', 10999, 8999, 6], ['6GB/128GB', 11999, 9999, 4]]],
            'Redmi A3' => [2024, [['3GB/64GB', 8999, 6999, 8], ['4GB/128GB', 9999, 7999, 5]]],
            'Xiaomi 14' => [2024, [['12GB/512GB', 79999, 69999, 1]]],
        ],
        'Vivo' => [
            'V30 Pro' => [2024, [['8GB/256GB', 46999, 41999, 2]]],
            'V30' => [2024, [['8GB/128GB', 36999, 33999, 3], ['8GB/256GB', 38999, 35999, 2]]],
            'T3 5G' => [2024, [['8GB/128GB', 21999, 19999, 4], ['8GB/256GB', 23999, 21999, 2]]],
            'Y28 5G' => [2024, [['4GB/128GB', 15999, 13999, 5], ['6GB/128GB', 16999, 14999, 3]]],
            'Y18' => [2024, [['4GB/64GB', 9999, 8999, 6], ['4GB/128GB', 10999, 9999, 4]]],
        ],
        'Oppo' => [
            'Reno 12 Pro' => [2024, [['12GB/256GB', 40999, 36999, 2]]],
            'Reno 12' => [2024, [['8GB/256GB', 32999, 30999, 3]]],
            'F27 Pro+' => [2024, [['8GB/128GB', 27999, 25999, 3], ['8GB/256GB', 29999, 27999, 2]]],
            'A79 5G' => [2023, [['8GB/128GB', 19999, 17999, 4]]],
            'A3x 5G' => [2024, [['4GB/64GB', 13999, 12499, 5], ['4GB/128GB', 14999, 13499, 4]]],
        ],
        'Realme' => [
            '13 Pro+ 5G' => [2024, [['8GB/256GB', 32999, 29999, 2], ['12GB/256GB', 34999, 31999, 2]]],
            '13 Pro 5G' => [2024, [['8GB/128GB', 26999, 23999, 3], ['8GB/256GB', 28999, 25999, 2]]],
            'Narzo 70 Pro 5G' => [2024, [['8GB/128GB', 21999, 19999, 3], ['8GB/256GB', 22999, 20999, 2]]],
            'C65 5G' => [2024, [['4GB/64GB', 11499, 10499, 6], ['6GB/128GB', 12999, 11499, 4]]],
            'C63' => [2024, [['4GB/128GB', 9999, 8999, 6]]],
        ],
        'OnePlus' => [
            'OnePlus 12' => [2024, [['12GB/256GB', 64999, 61999, 2], ['16GB/512GB', 69999, 66999, 1]]],
            'OnePlus 12R' => [2024, [['8GB/128GB', 39999, 37999, 3], ['16GB/256GB', 45999, 42999, 2]]],
            'Nord 4' => [2024, [['8GB/128GB', 29999, 29999, 3], ['8GB/256GB', 32999, 32999, 2]]],
            'Nord CE 4' => [2024, [['8GB/128GB', 24999, 23999, 4], ['8GB/256GB', 26999, 25999, 3]]],
            'Nord CE 4 Lite' => [2024, [['8GB/128GB', 19999, 18999, 4], ['8GB/256GB', 22999, 21999, 2]]],
        ],
        'Motorola' => [
            'Edge 50 Pro' => [2024, [['8GB/256GB', 31999, 29999, 2], ['12GB/256GB', 35999, 33999, 1]]],
            'Edge 50 Fusion' => [2024, [['8GB/128GB', 22999, 21999, 3], ['12GB/256GB', 24999, 23999, 2]]],
            'G85 5G' => [2024, [['8GB/128GB', 17999, 16999, 4], ['12GB/256GB', 19999, 18999, 2]]],
            'G64 5G' => [2024, [['8GB/128GB', 14999, 14999, 4], ['12GB/256GB', 16999, 16999, 2]]],
            'G34 5G' => [2024, [['4GB/128GB', 10999, 10999, 5], ['8GB/128GB', 11999, 11999, 3]]],
        ],
        'iQOO' => [
            'Neo 9 Pro' => [2024, [['8GB/256GB', 36999, 34999, 2]]],
            'Z9' => [2024, [['8GB/128GB', 19999, 18999, 4], ['8GB/256GB', 21999, 20999, 2]]],
            'Z9x' => [2024, [['6GB/128GB', 13999, 12999, 4], ['8GB/128GB', 15499, 14499, 3]]],
        ],
        'Nothing' => [
            'Phone (2)' => [2023, [['12GB/256GB', 44999, 39999, 1]]],
            'Phone (2a)' => [2024, [['8GB/128GB', 25999, 23999, 3], ['8GB/256GB', 27999, 25999, 2]]],
            'CMF Phone 1' => [2024, [['6GB/128GB', 15999, 15999, 4], ['8GB/128GB', 17999, 17999, 2]]],
        ],
        'Google' => [
            'Pixel 9' => [2024, [['12GB/256GB', 79999, 74999, 1]]],
            'Pixel 8a' => [2024, [['8GB/128GB', 52999, 39999, 2]]],
        ],
        'Infinix' => [
            'Note 40 5G' => [2024, [['8GB/256GB', 19999, 17999, 3]]],
            'Hot 40i' => [2024, [['8GB/128GB', 10999, 8999, 5]]],
        ],
        'Tecno' => [
            'Pova 6 Pro 5G' => [2024, [['8GB/256GB', 19999, 18999, 3]]],
            'Spark 20' => [2024, [['8GB/256GB', 10999, 9999, 4]]],
        ],
        'POCO' => [
            'X6 Pro 5G' => [2024, [['8GB/256GB', 26999, 24999, 3], ['12GB/512GB', 28999, 26999, 2]]],
            'M6 Pro 5G' => [2023, [['4GB/128GB', 10999, 9999, 5], ['6GB/128GB', 12999, 11499, 3]]],
            'C65' => [2023, [['4GB/128GB', 8999, 7999, 6]]],
        ],
    ];

    /** Accessories made for every phone model: [SKU code, category, name template, MRP, offer price for budget phones, offer price for premium phones, stock]. */
    private const PER_MODEL = [
        ['SIL', 'mobile-covers', 'Silicone Back Cover for %s', 499, 249, 399, 10],
        ['CLR', 'mobile-covers', 'Clear Shockproof Cover for %s', 399, 199, 299, 12],
        ['FLP', 'mobile-covers', 'Flip Wallet Cover for %s', 799, 449, 599, 5],
        ['TGL', 'screen-protectors', '9H Tempered Glass for %s', 299, 149, 249, 20],
    ];

    /** General accessories: [SKU, category, brand, name, MRP, offer, stock, compatible brand => [models] (empty = universal)]. */
    private const ACCESSORIES = [
        ['CHG-SAM25', 'chargers', 'Samsung', 'Samsung 25W USB-C Super Fast Charger', 1499, 1199, 15, ['Samsung' => '*']],
        ['CHG-APL20', 'chargers', 'Apple', 'Apple 20W USB-C Power Adapter', 1900, 1699, 8, ['Apple' => '*']],
        ['CHG-MI33', 'chargers', 'Xiaomi', 'Xiaomi 33W Fast Charger with Type-C Cable', 1299, 899, 12, ['Xiaomi' => '*', 'POCO' => '*']],
        ['CHG-GAN65', 'chargers', 'Portronics', 'Portronics 65W GaN Dual-Port Charger', 2999, 1799, 6, []],
        ['CBL-CC1', 'cables', 'Portronics', 'Type-C to Type-C Braided Cable 1m', 499, 299, 30, []],
        ['CBL-CL1', 'cables', 'Apple', 'USB-C to Lightning Cable 1m', 1900, 1499, 6, ['Apple' => ['iPhone 14', 'iPhone 13']]],
        ['EAR-AD141', 'earphones', 'boAt', 'boAt Airdopes 141 TWS Earbuds', 2999, 1299, 15, []],
        ['EAR-BUDS2', 'earphones', 'OnePlus', 'OnePlus Nord Buds 2r TWS', 2199, 1799, 8, []],
        ['EAR-BH100', 'earphones', 'boAt', 'boAt Bassheads 100 Wired Earphones', 999, 399, 25, []],
        ['HP-JBL510', 'headphones', 'JBL', 'JBL Tune 510BT Wireless Headphones', 4999, 3499, 4, []],
        ['PB-AMB20', 'power-banks', 'Ambrane', 'Ambrane 20000mAh 22.5W Power Bank', 2999, 1599, 8, []],
        ['PB-MI10', 'power-banks', 'Xiaomi', 'Xiaomi 10000mAh Pocket Power Bank', 1999, 1299, 6, []],
        ['SW-NOISE', 'smartwatches', 'Noise', 'Noise ColorFit Pro 5 Smartwatch', 5999, 2999, 4, []],
        ['SW-BOAT', 'smartwatches', 'boAt', 'boAt Wave Call 2 Smartwatch', 6999, 1499, 5, []],
        ['ACC-HOLDER', 'other-accessories', 'Portronics', 'Car Dashboard Mobile Holder', 999, 549, 10, []],
        ['ACC-SD128', 'other-accessories', 'SanDisk', 'SanDisk 128GB microSD Card', 1999, 999, 12, []],
    ];

    public function run(): void
    {
        $now = now();
        $cats = Category::pluck('id', 'slug');
        $area = Area::where('name', self::SHOP['area'])->value('id') ?? Area::value('id');

        // Brands and phone models (added if missing, so the catalogue matches the products).
        $models = [];
        foreach (self::PHONES as $brandName => $list) {
            $brand = Brand::firstOrCreate(['slug' => Str::slug($brandName)], ['name' => $brandName, 'is_active' => true]);
            foreach ($list as $modelName => [$year]) {
                $models[$brandName][$modelName] = PhoneModel::firstOrCreate(
                    ['brand_id' => $brand->id, 'name' => $modelName],
                    ['slug' => $this->uniqueModelSlug($brandName.' '.$modelName), 'release_year' => $year, 'is_active' => true],
                );
            }
        }
        foreach (['Portronics', 'boAt', 'JBL', 'Ambrane', 'Noise', 'SanDisk'] as $b) {
            Brand::firstOrCreate(['slug' => Str::slug($b)], ['name' => $b, 'is_active' => true]);
        }
        $brands = Brand::pluck('id', 'name');

        // The shop and its owner (signs in at /login with the shop phone number).
        $merchant = User::firstOrCreate(['phone' => self::MERCHANT_PHONE], ['name' => self::SHOP['owner_name'], 'role' => 'merchant', 'status' => 'active']);
        // Sign-in is by email code: give the owner a sign-in email if they don't have one (change it in Admin → Users).
        if (! $merchant->email && ! User::where('email', self::MERCHANT_EMAIL)->exists()) {
            $merchant->forceFill(['email' => self::MERCHANT_EMAIL])->save();
        }
        $merchant->merchantProfile()->firstOrCreate([], ['owner_name' => self::SHOP['owner_name']]);
        $shop = Shop::withTrashed()->where('merchant_id', $merchant->id)->first() ?? new Shop(['merchant_id' => $merchant->id, 'slug' => $this->uniqueShopSlug(self::SHOP['name'])]);
        $shop->fill([
            'name' => self::SHOP['name'], 'owner_name' => self::SHOP['owner_name'], 'phone' => self::SHOP['phone'], 'whatsapp' => self::SHOP['phone'],
            'address' => self::SHOP['address'], 'area_id' => $area, 'opens_at' => self::SHOP['opens_at'], 'closes_at' => self::SHOP['closes_at'],
            'open_days' => ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
            'description' => 'Cellular Shop — the latest smartphones from Samsung, Apple, Xiaomi, Vivo, Oppo, Realme, OnePlus and more, with covers, screen guards and accessories for every model. Genuine products with bill and warranty.',
            'pickup_available' => true, 'delivery_available' => true, 'delivery_fee' => self::SHOP['delivery_fee'],
            'delivery_notes' => 'Same-day delivery within Bhatkal for orders confirmed before 6 PM.',
            'status' => 'approved', 'approved_at' => $shop->approved_at ?? $now, 'is_featured' => true,
        ]);
        $shop->deleted_at = null;
        $shop->save();

        $i = 0;
        foreach (self::PHONES as $brandName => $list) {
            foreach ($list as $modelName => [$year, $variants]) {
                $model = $models[$brandName][$modelName];
                $display = $this->displayName($brandName, $modelName);
                $code = strtoupper(Str::substr(Str::slug($brandName, ''), 0, 3)).'-'.strtoupper(Str::slug(str_replace('+', ' plus', $modelName), ''));

                foreach ($variants as [$variant, $mrp, $offer, $stock]) {
                    $this->product($shop, 'PH-'.$code.($variant ? '-'.strtoupper(str_replace(['/', 'GB'], ['-', ''], $variant)) : ''), [
                        'category_id' => $cats['smartphones'], 'brand_id' => $brands[$brandName],
                        'name' => trim($display.($variant ? " ({$variant})" : '')),
                        'description' => "{$display}".($variant ? " — {$variant}" : '').'. Brand new, sealed box with 1-year manufacturer warranty and GST bill. Available at Cellular Shop, Main Road, Bhatkal.',
                        'price' => $mrp, 'discount_price' => $offer < $mrp ? $offer : null, 'stock' => $stock, 'confirmed_hours_ago' => $i % 30,
                    ], [$model->id]);
                }

                $premium = max(array_column($variants, 1)) >= 40000;
                foreach (self::PER_MODEL as [$sku, $cat, $template, $mrp, $budgetOffer, $premiumOffer, $stock]) {
                    $this->product($shop, $sku.'-'.$code, [
                        'category_id' => $cats[$cat], 'brand_id' => null,
                        'name' => sprintf($template, $display),
                        'description' => sprintf($template, $display).'. Exact fit with precise cut-outs for buttons, ports and camera.',
                        'price' => $mrp, 'discount_price' => $premium ? $premiumOffer : $budgetOffer, 'stock' => $stock, 'confirmed_hours_ago' => ($i * 7) % 48,
                    ], [$model->id]);
                }
                $i++;
            }
        }

        foreach (self::ACCESSORIES as [$sku, $cat, $brandName, $name, $mrp, $offer, $stock, $compat]) {
            $ids = [];
            foreach ($compat as $b => $list) {
                $ids = array_merge($ids, collect($models[$b] ?? [])->filter(fn ($m, $n) => $list === '*' || in_array($n, $list, true))->pluck('id')->all());
            }
            $this->product($shop, $sku, [
                'category_id' => $cats[$cat], 'brand_id' => $brands[$brandName] ?? null, 'name' => $name,
                'description' => "{$name}. 100% genuine with bill and warranty.",
                'price' => $mrp, 'discount_price' => $offer < $mrp ? $offer : null, 'stock' => $stock, 'confirmed_hours_ago' => 6,
            ], $ids);
        }

        $this->command?->info('Cellular Shop: '.Product::where('shop_id', $shop->id)->count().' products. Shop owner signs in with '.self::MERCHANT_EMAIL.'.');
    }

    /** Creates or updates one product (matched by shop + SKU) and its compatible models. */
    private function product(Shop $shop, string $sku, array $d, array $modelIds): void
    {
        $sku = Str::limit($sku, 60, '');
        $p = Product::withTrashed()->firstOrNew(['shop_id' => $shop->id, 'sku' => $sku]);
        $isNew = ! $p->exists;
        $p->fill([
            'category_id' => $d['category_id'], 'brand_id' => $d['brand_id'], 'name' => $d['name'], 'description' => $d['description'],
            'price' => $d['price'], 'discount_price' => $d['discount_price'], 'status' => 'active',
        ]);
        if ($isNew) {
            $p->slug = Str::slug($d['name']).'-'.Str::lower(Str::random(5));
            $p->stock_quantity = $d['stock'];
            $p->availability = $d['stock'] === 0 ? 'out_of_stock' : ($d['stock'] <= 2 ? 'limited' : 'in_stock');
            $p->stock_confirmed_at = now()->subHours($d['confirmed_hours_ago']);
        }
        $p->deleted_at = null;
        $p->save();
        if ($isNew) {
            $p->stockLogs()->create(['old_quantity' => 0, 'new_quantity' => $d['stock'], 'change' => $d['stock'], 'reason' => 'initial']);
        }
        $p->compatibleModels()->sync($modelIds);
    }

    /** "Samsung Galaxy S24", "Apple iPhone 16", "OnePlus 12", "Redmi Note 13 5G" — the brand once, never doubled. */
    private function displayName(string $brand, string $model): string
    {
        return str_starts_with($model, $brand) || str_starts_with($model, 'Redmi') ? $model : $brand.' '.$model;
    }

    private function uniqueModelSlug(string $name): string
    {
        $base = Str::slug($name);
        $slug = $base;
        for ($n = 2; PhoneModel::where('slug', $slug)->exists(); $n++) {
            $slug = $base.'-'.$n;
        }

        return $slug;
    }

    private function uniqueShopSlug(string $name): string
    {
        $base = Str::slug($name);
        $slug = $base;
        for ($n = 2; Shop::withTrashed()->where('slug', $slug)->exists(); $n++) {
            $slug = $base.'-'.$n;
        }

        return $slug;
    }
}
