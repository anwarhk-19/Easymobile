<?php

namespace App\Services;

use App\Models\Role;
use Database\Seeders\CellularShopSeeder;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

/**
 * Removes all store data — shops, products, orders, enquiries, repairs, reviews, complaints, settlements,
 * search history and every non-staff account — and then loads the single Cellular Shop catalogue.
 *
 * Kept: admin and support accounts (and their passwords), roles, areas, categories, brands, phone models,
 * settings, message templates, non-shop commission rules and the admin audit log.
 */
class StoreReset
{
    /** Child tables first, so foreign keys never block a delete. */
    private const TABLES = [
        'reviews', 'support_attachments', 'support_messages', 'support_tickets',
        'refunds', 'payments', 'order_status_histories', 'order_items', 'orders', 'settlements', 'enquiries',
        'repair_warranties', 'repair_status_histories', 'repair_parts', 'repair_quotations', 'repair_diagnoses', 'repair_images', 'repair_requests',
        'product_stock_logs', 'product_compatibilities', 'product_images', 'products',
        'shop_photos', 'shop_documents', 'merchant_agreements', 'shops',
        'technician_service_areas', 'technician_brands', 'technician_phone_models', 'technician_repair_categories',
        'technician_documents', 'technician_agreements', 'technician_profiles',
        'customer_profiles', 'merchant_profiles', 'search_logs', 'otp_codes',
    ];

    /** Folders holding uploaded store files (public and private disks). */
    private const FOLDERS = [
        'public' => ['products', 'shops', 'technicians'],
        'local' => ['repairs', 'tickets', 'shop-documents', 'technician-documents'],
    ];

    /**
     * Deletes every shop except the Cellular Shop — with their products, orders, enquiries, settlements,
     * reviews and photos — and the owner accounts of those shops. The Cellular Shop (created if missing),
     * its products and photos, customers, technicians and staff accounts are kept.
     *
     * @return array{shops_removed:int, products_removed:int, orders_removed:int, owners_removed:int, cellular_products:int}
     */
    public function keepOnlyCellularShop(): array
    {
        app(CellularShopSeeder::class)->run(); // ensures the Cellular Shop exists; existing products are only updated
        $ownerId = DB::table('users')->where('phone', CellularShopSeeder::MERCHANT_PHONE)->value('id');
        $keepShopId = DB::table('shops')->where('merchant_id', $ownerId)->value('id');

        $shopIds = DB::table('shops')->where('id', '!=', $keepShopId)->pluck('id');
        $productIds = DB::table('products')->whereIn('shop_id', $shopIds)->pluck('id');
        $orderIds = DB::table('orders')->whereIn('shop_id', $shopIds)->pluck('id');
        $ownerIds = DB::table('shops')->whereIn('id', $shopIds)->pluck('merchant_id')->unique()->reject(fn ($id) => $id === $ownerId);
        $photos = DB::table('product_images')->whereIn('product_id', $productIds)->pluck('path')
            ->merge(DB::table('shop_photos')->whereIn('shop_id', $shopIds)->pluck('path'))
            ->merge(DB::table('shops')->whereIn('id', $shopIds)->whereNotNull('logo_path')->pluck('logo_path'));

        $result = ['shops_removed' => $shopIds->count(), 'products_removed' => $productIds->count(), 'orders_removed' => $orderIds->count()];

        DB::transaction(function () use ($shopIds, $productIds, $orderIds, $ownerIds, &$result) {
            // Reviews are polymorphic (no foreign key), so remove them explicitly.
            DB::table('reviews')->where(fn ($q) => $q->where('reviewable_type', 'shop')->whereIn('reviewable_id', $shopIds))
                ->orWhere(fn ($q) => $q->where('reviewable_type', 'product')->whereIn('reviewable_id', $productIds))
                ->orWhereIn('order_id', $orderIds)->delete();
            foreach (['order_status_histories', 'order_items', 'payments', 'refunds'] as $t) {
                DB::table($t)->whereIn('order_id', $orderIds)->delete();
            }
            DB::table('support_tickets')->whereIn('order_id', $orderIds)->update(['order_id' => null]);
            DB::table('orders')->whereIn('id', $orderIds)->delete();
            DB::table('enquiries')->whereIn('shop_id', $shopIds)->delete();
            DB::table('settlements')->whereIn('shop_id', $shopIds)->delete();
            foreach (['product_stock_logs', 'product_compatibilities', 'product_images'] as $t) {
                DB::table($t)->whereIn('product_id', $productIds)->delete();
            }
            DB::table('order_items')->whereIn('product_id', $productIds)->update(['product_id' => null]);
            DB::table('products')->whereIn('id', $productIds)->delete();
            foreach (['shop_photos', 'shop_documents', 'merchant_agreements', 'commissions'] as $t) {
                DB::table($t)->whereIn('shop_id', $shopIds)->delete();
            }
            DB::table('shops')->whereIn('id', $shopIds)->delete();

            // Owner accounts of the removed shops (only shop-owner accounts; nobody else).
            $owners = DB::table('users')->whereIn('id', $ownerIds)->where('role', Role::MERCHANT)->pluck('id');
            DB::table('personal_access_tokens')->where('tokenable_type', 'user')->whereIn('tokenable_id', $owners)->delete();
            DB::table('notifications')->where('notifiable_type', 'user')->whereIn('notifiable_id', $owners)->delete();
            DB::table('merchant_profiles')->whereIn('user_id', $owners)->delete();
            $result['owners_removed'] = DB::table('users')->whereIn('id', $owners)->delete();
        });

        // Remove the deleted shops' image files (local disk or R2). Links to other sites are left alone.
        foreach ($photos as $path) {
            try {
                if (! str_starts_with($path, 'http')) {
                    Storage::disk('public')->delete($path);
                } elseif (config('filesystems.media') === 'r2' && ($base = rtrim((string) config('filesystems.disks.r2.url'), '/')) && str_starts_with($path, $base.'/')) {
                    Storage::disk('r2')->delete(substr($path, strlen($base) + 1));
                }
            } catch (\Throwable $e) {
                report($e);
            }
        }
        Cache::flush();
        $result['cellular_products'] = (int) DB::table('products')->where('shop_id', $keepShopId)->count();

        return $result;
    }

    /** @return array{removed: array<string,int>, products: int} */
    public function run(bool $loadCellularShop = true): array
    {
        $staff = [Role::ADMIN, Role::SUPPORT];
        $removed = [];

        DB::transaction(function () use ($staff, &$removed) {
            foreach (self::TABLES as $table) {
                if (Schema::hasTable($table)) {
                    $removed[$table] = DB::table($table)->delete();
                }
            }
            $removed['shop_commission_rules'] = DB::table('commissions')->where('scope', 'shop')->delete();

            $userIds = DB::table('users')->whereNotIn('role', $staff)->pluck('id');
            foreach ($userIds->chunk(500) as $ids) {
                DB::table('personal_access_tokens')->where('tokenable_type', 'user')->whereIn('tokenable_id', $ids)->delete();
                DB::table('notifications')->where('notifiable_type', 'user')->whereIn('notifiable_id', $ids)->delete();
                DB::table('sessions')->whereIn('user_id', $ids)->delete();
            }
            $removed['accounts'] = DB::table('users')->whereNotIn('role', $staff)->delete();
        });

        $folders = self::FOLDERS;
        if (config('filesystems.media') === 'r2') {
            $folders['r2'] = self::FOLDERS['public']; // photos uploaded to the Cloudflare R2 bucket
        }
        foreach ($folders as $disk => $list) {
            foreach ($list as $folder) {
                try {
                    Storage::disk($disk)->deleteDirectory($folder);
                } catch (\Throwable $e) {
                    report($e); // a storage hiccup must not undo the database reset
                }
            }
        }
        foreach (['config', 'route', 'view'] as $c) {
            try {
                Artisan::call("{$c}:clear");
            } catch (\Throwable) {
            }
        }
        Cache::flush();

        if ($loadCellularShop) {
            app(CellularShopSeeder::class)->run();
        }

        return ['removed' => $removed, 'products' => (int) DB::table('products')->count()];
    }
}
