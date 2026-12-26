<?php

namespace App\Http\Controllers\Api\Merchant;

use App\Http\Requests\ProductRequest;
use App\Models\Product;
use App\Models\Setting;
use App\Services\FileStore;
use App\Services\ProductPhotoMatcher;
use App\Services\RemoteImage;
use App\Services\StockService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ProductController extends MerchantController
{
    /** @var string[] Problems saving pasted image links during this request (shown to the merchant). */
    private array $imageWarnings = [];

    public function __construct(private StockService $stock, private FileStore $files, private RemoteImage $remote) {}

    public function index(Request $request): JsonResponse
    {
        $shop = $this->shop($request);
        $q = Product::where('shop_id', $shop->id)->with(['primaryImage', 'category:id,name', 'brand:id,name'])->latest('updated_at');
        if ($request->filled('q')) {
            $like = '%'.$request->input('q').'%';
            $q->where(fn ($s) => $s->where('name', 'like', $like)->orWhere('sku', 'like', $like));
        }
        if ($request->filled('status')) {
            match ($request->input('status')) {
                'out_of_stock' => $q->where('availability', 'out_of_stock'),
                'suspended' => $q->where('is_suspended', true),
                'stale' => $q->where(fn ($s) => $s->whereNull('stock_confirmed_at')->orWhere('stock_confirmed_at', '<', now()->subDays((int) Setting::get('stock_stale_days')))),
                default => $q->where('status', $request->input('status')),
            };
        }
        if ($request->filled('category_id')) {
            $q->where('category_id', $request->integer('category_id'));
        }

        return response()->json($q->paginate(25)->withQueryString());
    }

    public function show(Request $request, Product $product): JsonResponse
    {
        Gate::authorize('manage', $product);

        return response()->json(['product' => $product->load(['images', 'compatibleModels.brand:id,name', 'category:id,name', 'brand:id,name'])]);
    }

    public function store(ProductRequest $request): JsonResponse
    {
        $shop = $this->shop($request);
        $data = $request->validated();
        $product = DB::transaction(function () use ($shop, $data, $request) {
            $product = Product::create(Arr::except($data, ['compatible_model_ids', 'images', 'image_urls', 'stock_quantity']) + [
                'shop_id' => $shop->id,
                'slug' => Str::slug($data['name']).'-'.Str::lower(Str::random(6)),
                'status' => $data['status'] ?? 'active',
                'stock_quantity' => 0,
            ]);
            $product->compatibleModels()->sync($data['compatible_model_ids'] ?? []);
            $this->stock->set($product, (int) $data['stock_quantity'], 'initial');
            $product->update(['availability' => $data['availability'] === 'on_order' && (int) $data['stock_quantity'] === 0 ? 'on_order' : $product->availability]);
            $this->storeImages($product, $request);

            return $product;
        });

        return response()->json(['product' => $product->load('images', 'compatibleModels'), 'image_warnings' => $this->imageWarnings], 201);
    }

    public function update(ProductRequest $request, Product $product): JsonResponse
    {
        Gate::authorize('manage', $product);
        $data = $request->validated();
        DB::transaction(function () use ($product, $data, $request) {
            $product->update(Arr::except($data, ['compatible_model_ids', 'images', 'image_urls', 'stock_quantity', 'availability']));
            $product->compatibleModels()->sync($data['compatible_model_ids'] ?? []);
            if ((int) $data['stock_quantity'] !== (int) $product->stock_quantity) {
                $this->stock->set($product, (int) $data['stock_quantity'], 'manual_update');
            }
            // Explicit availability overrides such as "on order" are respected when stock is zero.
            if ($data['availability'] === 'on_order' || $data['availability'] === 'out_of_stock') {
                $product->update(['availability' => $product->stock_quantity === 0 ? $data['availability'] : $product->availability]);
            }
            $this->storeImages($product, $request);
        });

        return response()->json(['product' => $product->fresh(['images', 'compatibleModels']), 'image_warnings' => $this->imageWarnings]);
    }

    public function destroy(Request $request, Product $product): JsonResponse
    {
        Gate::authorize('manage', $product);
        $product->update(['status' => 'inactive']);
        $product->delete();

        return response()->json(['message' => 'Product deleted.']);
    }

    public function toggle(Request $request, Product $product): JsonResponse
    {
        Gate::authorize('manage', $product);
        $product->update(['status' => $product->status === 'active' ? 'inactive' : 'active']);

        return response()->json(['product' => $product]);
    }

    public function updateStock(Request $request, Product $product): JsonResponse
    {
        Gate::authorize('manage', $product);
        $data = $request->validate([
            'quantity' => ['required', 'integer', 'min:0', 'max:100000'],
            'reason' => ['required', Rule::in(['restock', 'sale_offline', 'damaged', 'correction', 'returned', 'confirmed'])],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        return response()->json(['product' => $this->stock->set($product, $data['quantity'], $data['reason'], $data['note'] ?? null)]);
    }

    /** "Stock is still accurate" — refreshes the freshness timestamp without changing quantity. */
    public function confirmStock(Request $request, Product $product): JsonResponse
    {
        Gate::authorize('manage', $product);

        return response()->json(['product' => $this->stock->set($product, (int) $product->stock_quantity, 'confirmed')]);
    }

    public function confirmAllStock(Request $request): JsonResponse
    {
        $shop = $this->shop($request);
        $count = 0;
        Product::where('shop_id', $shop->id)->where('status', 'active')->each(function (Product $p) use (&$count) {
            $this->stock->set($p, (int) $p->stock_quantity, 'confirmed');
            $count++;
        });

        return response()->json(['message' => "Stock confirmed for {$count} products."]);
    }

    /** Phones in the shop with the file name to use for each and whether they already have photos. */
    public function photoChecklist(Request $request): JsonResponse
    {
        $items = (new ProductPhotoMatcher($this->shop($request), $this->files))->checklist();

        return response()->json(['models' => $items, 'missing' => $items->where('with_photo', 0)->count()]);
    }

    /** Bulk photo upload: each file is matched to existing products by its name (model name or SKU). */
    public function bulkPhotos(Request $request): JsonResponse
    {
        $request->validate([
            'photos' => ['required', 'array', 'max:20'],
            'photos.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'replace' => ['nullable', 'boolean'],
        ]);
        $matcher = new ProductPhotoMatcher($this->shop($request), $this->files);
        $replaced = [];
        $results = collect($request->file('photos'))->map(fn ($f) => $matcher->attach($f, $request->boolean('replace'), $replaced));

        return response()->json([
            'matched' => $results->where('products', '>', 0)->values(),
            'unmatched' => $results->where('products', 0)->pluck('file')->values(),
        ]);
    }

    public function stockLogs(Request $request, Product $product): JsonResponse
    {
        Gate::authorize('manage', $product);

        return response()->json($product->stockLogs()->with('user:id,name')->paginate(30));
    }

    public function deleteImage(Request $request, Product $product, int $image): JsonResponse
    {
        Gate::authorize('manage', $product);
        $product->images()->whereKey($image)->firstOrFail()->delete();

        return response()->json(['message' => 'Image removed.']);
    }

    private function storeImages(Product $product, Request $request): void
    {
        $sort = (int) $product->images()->max('sort_order');
        foreach ($request->file('images', []) as $img) {
            $product->images()->create(['path' => $this->files->storePublic($img, 'products/'.$product->id), 'sort_order' => ++$sort]);
        }
        // Pasted links: download the image and store it like an upload (R2 or this server). If a download fails,
        // keep the link itself so the product still gets its photo, and tell the merchant why.
        foreach (array_unique(array_filter((array) $request->input('image_urls', []))) as $url) {
            try {
                $img = $this->remote->fetch($url);
                $path = $this->files->storePublicContents($img['contents'], $img['extension'], 'products/'.$product->id);
            } catch (\Throwable $e) {
                if (str_contains($e->getMessage(), 'private or internal')) {
                    $this->imageWarnings[] = "Skipped {$url}: links to private or internal addresses are not allowed.";

                    continue; // never store such links
                }
                $this->imageWarnings[] = "Couldn't save {$url}: ".($e instanceof \RuntimeException ? $e->getMessage() : 'the website could not be reached.').' The link is used as-is.';
                if ($product->images()->where('path', $url)->exists()) {
                    continue;
                }
                $path = $url;
            }
            $product->images()->create(['path' => $path, 'sort_order' => ++$sort]);
        }
    }
}
