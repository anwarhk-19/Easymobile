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
