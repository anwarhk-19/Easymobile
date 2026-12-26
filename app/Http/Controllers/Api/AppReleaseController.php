<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Android app (APK) distribution: the admin uploads a build, the website offers it for download.
 * The APK is kept on the server's private disk and streamed through the API, so it works the same
 * whether photos are on this server or on Cloudflare R2.
 */
class AppReleaseController extends Controller
{
    private const KEY = 'app.android';

    private const DIR = 'app-releases';

    private static function release(): ?array
    {
        $r = Setting::get(self::KEY);

        return is_array($r) && ! empty($r['path']) && Storage::disk('local')->exists($r['path']) ? $r : null;
    }

    private static function present(?array $r): array
    {
        return $r ? [
            'available' => true,
            'version' => $r['version'],
            'version_code' => $r['version_code'] ?? null,
            'notes' => $r['notes'] ?? null,
            'size_bytes' => $r['size'],
            'released_at' => $r['released_at'],
            'download_url' => url('/api/v1/app/android/download'),
            'file_name' => $r['file_name'],
        ] : ['available' => false];
    }

    /** Public: latest Android release (for the download page, and for the app to check for updates). */
    public function latest(): JsonResponse
    {
        return response()->json(self::present(self::release()))->header('Cache-Control', 'no-cache');
    }

    /** Public: the APK itself. */
    public function download(): StreamedResponse
    {
        $r = self::release() ?? abort(404, 'The Android app is not available yet.');
        Setting::put('app.android.downloads', (int) Setting::get('app.android.downloads', 0) + 1);

        return Storage::disk('local')->download($r['path'], $r['file_name'], [
            'Content-Type' => 'application/vnd.android.package-archive',
            'Cache-Control' => 'no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /** Admin: current release + download count. */
    public function show(): JsonResponse
    {
        return response()->json(['release' => self::present(self::release()), 'downloads' => (int) Setting::get('app.android.downloads', 0)]);
    }

    /** Admin: upload a new APK (replaces the previous one). */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'apk' => ['required', 'file', 'max:153600'], // 150 MB
            'version' => ['required', 'string', 'max:20', 'regex:/^\d+(\.\d+){0,3}$/'],
            'version_code' => ['nullable', 'integer', 'min:1', 'max:2100000000'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ], ['version.regex' => 'Use a version like 1.0 or 1.2.3.', 'apk.max' => 'The APK must be 150 MB or smaller.']);

        $file = $request->file('apk');
        // An APK is a ZIP containing AndroidManifest.xml. Check the content, not just the name.
        $isApk = strtolower($file->getClientOriginalExtension()) === 'apk' && self::looksLikeApk($file->getRealPath());
        if (! $isApk) {
            throw ValidationException::withMessages(['apk' => 'This doesn’t look like an Android APK file.']);
        }

        $old = self::release();
        $name = 'bhatkal-mobile-hub-'.$data['version'].'.apk';
        $path = $file->storeAs(self::DIR, $name, 'local');
        if ($old && $old['path'] !== $path) {
            Storage::disk('local')->delete($old['path']);
        }
        Setting::put(self::KEY, [
            'path' => $path, 'file_name' => $name, 'version' => $data['version'], 'version_code' => $data['version_code'] ?? null,
            'notes' => $data['notes'] ?? null, 'size' => $file->getSize(), 'released_at' => now()->toIso8601String(),
        ]);
        AuditLogger::log('app.android.released', null, "Published Android app {$data['version']}");

        return response()->json(['message' => 'Android app '.$data['version'].' is now available to download.', 'release' => self::present(self::release())], 201);
    }

    /** Admin: stop offering the app. */
    public function destroy(): JsonResponse
    {
        if ($r = self::release()) {
            Storage::disk('local')->delete($r['path']);
        }
        Setting::put(self::KEY, null);
        AuditLogger::log('app.android.removed', null, 'Removed the Android app download');

        return response()->json(['message' => 'The Android app download was removed.', 'release' => ['available' => false]]);
    }

    private static function looksLikeApk(string $path): bool
    {
        $fh = @fopen($path, 'rb');
        $sig = $fh ? fread($fh, 4) : '';
        $fh && fclose($fh);
        if ($sig !== "PK\x03\x04") {
            return false;
        }
        if (! class_exists(\ZipArchive::class)) {
            return true; // ZIP signature is the best check available without the zip extension
        }
        $zip = new \ZipArchive;
        if ($zip->open($path) !== true) {
            return false;
        }
        $ok = $zip->locateName('AndroidManifest.xml') !== false;
        $zip->close();

        return $ok;
    }
}
