<?php

namespace Database\Seeders;

use App\Models\Shop;
use App\Services\FileStore;
use App\Services\ProductPhotoMatcher;
use Illuminate\Database\Seeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;

/**
 * Bulk-attaches photos from a folder on the server to the Cellular Shop's existing products.
 *
 * 1. Upload your photos (hPanel → File Manager) to storage/app/phone-images/ in the site folder.
 *    Name each file after the phone model ("samsung-galaxy-s24.jpg", extra photos "samsung-galaxy-s24-2.jpg")
 *    or after a product SKU. The shop portal's Products → Bulk photos page lists the exact names.
 * 2. Run: php artisan db:seed --class=PhoneImagesSeeder --force
 *
 * Photos are stored where uploads go (Cloudflare R2 when MEDIA_DISK=r2). Matched files are moved to
 * storage/app/phone-images/done/ so running it again never adds duplicates. Set PHONE_IMAGES_REPLACE=true
 * to replace existing photos instead of adding to them.
 */
class PhoneImagesSeeder extends Seeder
{
    public function run(): void
    {
        $dir = storage_path('app/phone-images');
        File::ensureDirectoryExists($dir.'/done');
        $shop = Shop::whereHas('merchant', fn ($q) => $q->where('phone', CellularShopSeeder::MERCHANT_PHONE))->first();
        if (! $shop) {
            $this->command?->error('Cellular Shop not found. Run CellularShopSeeder first.');

            return;
        }

        $matcher = new ProductPhotoMatcher($shop, app(FileStore::class));
        $replace = filter_var(env('PHONE_IMAGES_REPLACE', false), FILTER_VALIDATE_BOOL);
        $replaced = [];
        $matched = $unmatched = 0;

        foreach (File::files($dir) as $f) {
            if (! in_array(strtolower($f->getExtension()), ['jpg', 'jpeg', 'png', 'webp'], true)) {
                continue;
            }
            $upload = new UploadedFile($f->getPathname(), $f->getFilename(), null, null, true);
            $r = $matcher->attach($upload, $replace, $replaced);
            if ($r['products'] > 0) {
                $matched++;
                File::move($f->getPathname(), $dir.'/done/'.$f->getFilename());
                $this->command?->line("✓ {$f->getFilename()} → {$r['label']} ({$r['products']} product(s))");
            } else {
                $unmatched++;
                $this->command?->warn("✗ {$f->getFilename()} — no product with this name. Rename it (see Products → Bulk photos).");
            }
        }

        $this->command?->info("{$matched} photo(s) attached, {$unmatched} not matched. Folder: storage/app/phone-images/");
    }
}
