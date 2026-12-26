<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class FileStore
{
    /**
     * Public images (product photos, logos). Files get random names so uploads can't be guessed or overwrite each other.
     *
     * On the local 'public' disk the relative path is returned. On a cloud disk (Cloudflare R2) the file's full public
     * URL is returned and stored, so images uploaded before and after switching storage both keep working.
     */
    public function storePublic(UploadedFile $file, string $dir): string
    {
        $disk = config('filesystems.media', 'public');
        $name = Str::uuid().'.'.$file->extension();
        if ($disk === 'public') {
            return $file->storeAs($dir, $name, 'public');
        }

        try {
            return Storage::disk($disk)->url($file->storeAs($dir, $name, $disk));
        } catch (\Throwable $e) {
            // Cloud storage refused or failed (wrong keys, permissions, network): keep the shop working by saving
            // the photo on this server instead, and log why so /status and the logs show what to fix.
            Log::error("Upload to {$disk} failed, saved on this server instead: ".Str::limit($e->getMessage(), 300));

            return $file->storeAs($dir, $name, 'public');
        }
    }

    /** Same as storePublic, for image bytes that were downloaded rather than uploaded. */
    public function storePublicContents(string $contents, string $extension, string $dir): string
    {
        $disk = config('filesystems.media', 'public');
        $path = trim($dir, '/').'/'.Str::uuid().'.'.$extension;
        if ($disk !== 'public') {
            try {
                Storage::disk($disk)->put($path, $contents);

                return Storage::disk($disk)->url($path);
            } catch (\Throwable $e) {
                Log::error("Upload to {$disk} failed, saved on this server instead: ".Str::limit($e->getMessage(), 300));
            }
        }
        Storage::disk('public')->put($path, $contents);

        return $path;
    }

    /** Private files (verification documents, evidence, repair photos) — never web-accessible directly. */
    public function storePrivate(UploadedFile $file, string $dir): string
    {
        return $file->storeAs($dir, Str::uuid().'.'.$file->extension(), 'local');
    }
}
