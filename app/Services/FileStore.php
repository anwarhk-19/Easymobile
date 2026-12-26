<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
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
        $path = $file->storeAs($dir, Str::uuid().'.'.$file->extension(), $disk);

        return $disk === 'public' ? $path : Storage::disk($disk)->url($path);
    }

    /** Private files (verification documents, evidence, repair photos) — never web-accessible directly. */
    public function storePrivate(UploadedFile $file, string $dir): string
    {
        return $file->storeAs($dir, Str::uuid().'.'.$file->extension(), 'local');
    }
}
