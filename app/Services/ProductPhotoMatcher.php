<?php

namespace App\Services;

use App\Models\Category;
use App\Models\Product;
use App\Models\Shop;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Matches photo file names to a shop's existing products and attaches them.
 *
 *  - "samsung-galaxy-s24.jpg", "galaxy s24.png", "Galaxy_S24-2.webp" → every phone variant of that model
 *  - "PH-SAM-GALAXYS24-8-128.jpg" (a product SKU)                      → that one product
 *
 * Matching ignores case, spaces, dashes and underscores ("+" counts as "plus"). A trailing "-2", "_3" or " (4)"
 * marks extra photos of the same model. Only phones are matched by model name, never covers or glass.
 */
class ProductPhotoMatcher
{
    /** @var array<string, array{label:string, product_ids:int[]}>|null */
    private ?array $index = null;

    public function __construct(private Shop $shop, private FileStore $files) {}

    public static function normalize(string $s): string
    {
        return preg_replace('/[^a-z0-9]/', '', str_replace('+', 'plus', Str::lower($s)));
    }

    /** File-name-friendly suggestion for a model, e.g. "samsung-galaxy-s24". */
    public static function suggestedName(string $brand, string $model): string
    {
        $full = str_starts_with($model, $brand) || str_starts_with($model, 'Redmi') ? $model : "{$brand} {$model}";

        return Str::slug(str_replace('+', ' plus', $full));
    }

    /** @return array{label:string, product_ids:int[]}|null */
    public function match(string $filename): ?array
    {
        $stem = pathinfo($filename, PATHINFO_FILENAME);
        $index = $this->index();
        foreach ([$stem, preg_replace('/(\s*\(\d+\)|[\s_-]+\d{1,2})$/', '', $stem)] as $try) {
            $key = self::normalize((string) $try);
            if ($key !== '' && isset($index[$key])) {
                return $index[$key];
            }
        }

        return null;
    }

    /**
     * Stores the file once and attaches it to every matched product.
     *
     * @param  array<int, bool>  $replaced  product ids whose old photos were already removed in this batch
     * @return array{file:string, label:?string, products:int}
     */
    public function attach(UploadedFile $file, bool $replace, array &$replaced = []): array
    {
        $m = $this->match($file->getClientOriginalName());
        if (! $m) {
            return ['file' => $file->getClientOriginalName(), 'label' => null, 'products' => 0];
        }
        $path = $this->files->storePublic($file, 'products/bulk');
        foreach (Product::whereIn('id', $m['product_ids'])->get() as $p) {
            if ($replace && empty($replaced[$p->id])) {
                $p->images()->delete();
                $replaced[$p->id] = true;
            }
            $p->images()->create(['path' => $path, 'sort_order' => (int) $p->images()->max('sort_order') + 1]);
        }

        return ['file' => $file->getClientOriginalName(), 'label' => $m['label'], 'products' => count($m['product_ids'])];
    }

    /**
     * Phone models in this shop with their suggested file name and whether they already have photos.
     *
     * @return Collection<int, array{label:string, file_name:string, variants:int, with_photo:int}>
     */
    public function checklist(): Collection
    {
        return $this->phones()->groupBy(fn ($p) => $p->compatibleModels->first()?->id)->filter(fn ($g, $id) => $id)
            ->map(function ($group) {
                $model = $group->first()->compatibleModels->first();

                return [
                    'label' => trim(($model->brand?->name ?? '').' '.$model->name),
                    'file_name' => self::suggestedName($model->brand?->name ?? '', $model->name),
                    'variants' => $group->count(),
                    'with_photo' => $group->filter(fn ($p) => $p->images_count > 0)->count(),
                ];
            })->sortBy('label')->values();
    }

    /** @return array<string, array{label:string, product_ids:int[]}> */
    private function index(): array
    {
        if ($this->index !== null) {
            return $this->index;
        }
        $index = [];
        foreach ($this->phones() as $p) {
            foreach ($p->compatibleModels as $m) {
                $brand = $m->brand?->name ?? '';
                foreach ([$brand.$m->name, $m->name, self::suggestedName($brand, $m->name)] as $k) {
                    $key = self::normalize($k);
                    $index[$key] ??= ['label' => trim("{$brand} {$m->name}"), 'product_ids' => []];
                    $index[$key]['product_ids'][] = $p->id;
                }
            }
        }
        // SKUs target exactly one product (any category) and win over model names.
        Product::where('shop_id', $this->shop->id)->get(['id', 'sku', 'name'])->each(function ($p) use (&$index) {
            $index[self::normalize($p->sku)] = ['label' => $p->name, 'product_ids' => [$p->id]];
        });
        foreach ($index as &$v) {
            $v['product_ids'] = array_values(array_unique($v['product_ids']));
        }

        return $this->index = $index;
    }

    private function phones()
    {
        return Product::where('shop_id', $this->shop->id)
            ->where('category_id', Category::where('slug', 'smartphones')->value('id'))
            ->with('compatibleModels.brand:id,name')->withCount('images')->get();
    }
}
