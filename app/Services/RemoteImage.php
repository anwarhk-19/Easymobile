<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Downloads an image from a pasted link so it can be stored like an uploaded file.
 *
 * Guards: http(s) only, public internet addresses only (also after redirects), at most 3 redirects,
 * 15-second timeout, 5 MB limit, and the bytes must decode as a JPG, PNG, WEBP or GIF image.
 */
class RemoteImage
{
    public const MAX_BYTES = 5 * 1024 * 1024;

    private const TYPES = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp', IMAGETYPE_GIF => 'gif'];

    /** @return array{contents:string, extension:string} */
    public function fetch(string $url): array
    {
        self::assertPublicUrl($url);

        $response = Http::timeout(15)->connectTimeout(8)
            ->withHeaders(['User-Agent' => 'Mozilla/5.0 (compatible; ShopImageFetcher/1.0)', 'Accept' => 'image/*'])
            ->withOptions([
                'stream' => false,
                'allow_redirects' => ['max' => 3, 'protocols' => ['http', 'https'], 'on_redirect' => fn ($req, $res, $uri) => self::assertPublicUrl((string) $uri)],
                'on_headers' => function ($res) {
                    if ((int) $res->getHeaderLine('Content-Length') > self::MAX_BYTES) {
                        throw new RuntimeException('The image is larger than 5 MB.');
                    }
                },
            ])->get($url);

        if (! $response->successful()) {
            throw new RuntimeException("The website returned an error ({$response->status()}).");
        }
        $body = $response->body();
        if (strlen($body) > self::MAX_BYTES) {
            throw new RuntimeException('The image is larger than 5 MB.');
        }
        $info = @getimagesizefromstring($body);
        if (! $info || ! isset(self::TYPES[$info[2]])) {
            throw new RuntimeException('The link is not a JPG, PNG, WEBP or GIF image (it may be a web page).');
        }

        return ['contents' => $body, 'extension' => self::TYPES[$info[2]]];
    }

    /** Refuses links to this server, private networks and other non-public addresses. */
    public static function assertPublicUrl(string $url): void
    {
        $parts = parse_url($url);
        $host = $parts['host'] ?? null;
        if (! in_array(strtolower($parts['scheme'] ?? ''), ['http', 'https'], true) || ! $host) {
            throw new RuntimeException('Only http(s) image links are allowed.');
        }
        $host = trim($host, '[]');
        $ips = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : array_merge(
            array_column(@dns_get_record($host, DNS_A) ?: [], 'ip'),
            array_column(@dns_get_record($host, DNS_AAAA) ?: [], 'ipv6'),
        );
        if ($ips === [] && ($resolved = gethostbyname($host)) !== $host) {
            $ips = [$resolved];
        }
        if ($ips === []) {
            throw new RuntimeException('The website address could not be found.');
        }
        foreach ($ips as $ip) {
            if (! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                throw new RuntimeException('Links to private or internal addresses are not allowed.');
            }
        }
    }
}
