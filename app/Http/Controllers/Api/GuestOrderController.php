<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\GuestOrderRequest;
use App\Models\Order;
use App\Models\Role;
use App\Models\Shop;
use App\Models\User;
use App\Services\OrderService;
use App\Services\WhatsAppLinkBuilder;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Guest checkout: order requests without signing in. A mobile number is compulsory.
 *
 * The order is linked to the customer account for that number (created if new), so it appears under
 * "My orders" once that number signs in with OTP. Ordering NEVER signs anyone in: the guest only gets
 * a secret token for this one order, used by the tracking page to view it and to accept the quotation,
 * cancel or confirm receipt.
 */
class GuestOrderController extends Controller
{
    public function __construct(private OrderService $orders) {}

    public function store(GuestOrderRequest $request): JsonResponse
    {
        $data = $request->validated();
        $phone = Phone::normalize($data['phone']) ?? throw ValidationException::withMessages(['phone' => 'Enter a valid 10-digit Indian mobile number.']);

        $existing = User::withTrashed()->where('phone', $phone)->first();
        if ($existing && ($existing->role !== Role::CUSTOMER || $existing->trashed())) {
            throw ValidationException::withMessages(['phone' => 'This number belongs to a shop, technician or staff account. Please use a different number.']);
        }
        if ($existing && ! $existing->isActive()) {
            throw ValidationException::withMessages(['phone' => 'This number’s account is suspended. Please contact support.']);
        }

        $token = Str::random(40);
        $order = DB::transaction(function () use ($existing, $phone, $data, $token) {
            $customer = $existing ?? tap(User::create(['name' => $data['name'], 'phone' => $phone, 'role' => Role::CUSTOMER, 'status' => User::STATUS_ACTIVE]),
                fn ($u) => $u->customerProfile()->create(['address' => $data['delivery_address'] ?? null, 'area_id' => $data['delivery_area_id'] ?? null]));
            unset($data['enquiry_id']);
            $note = trim('Guest order — '.$data['name'].' (+91 '.$phone.')'.(empty($data['customer_note']) ? '' : '. '.$data['customer_note']));
            $order = $this->orders->createRequest($customer, Shop::findOrFail($data['shop_id']), $data['items'], ['customer_note' => $note] + $data);
            $order->forceFill(['is_guest' => true, 'guest_token_hash' => hash('sha256', $token)])->save();

            return $order;
        });

        return response()->json([
            'order' => ['id' => $order->id, 'reference' => $order->reference, 'status' => $order->status],
            'token' => $token,
            'message' => 'Order request sent. The shop will confirm availability and the final price — keep this page to track it.',
        ], 201);
    }

    public function show(Request $request, string $reference, WhatsAppLinkBuilder $wa): JsonResponse
    {
        $order = $this->authorizedOrder($request, $reference);
        $order->load(['shop:id,name,slug,phone,whatsapp,address,area_id,maps_url,latitude,longitude', 'shop.area:id,name', 'items.product:id,slug,name', 'histories.user', 'payments', 'refunds', 'deliveryArea:id,name']);

        return response()->json(['order' => $order, 'reviews' => [], 'can_review' => false, 'guest' => true, 'whatsapp_link' => $wa->forOrder($order)]);
    }

    public function accept(Request $request, string $reference): JsonResponse
    {
        $order = $this->authorizedOrder($request, $reference);

        return response()->json(['order' => $this->orders->accept($order, $order->customer)]);
    }

    public function cancel(Request $request, string $reference): JsonResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'max:500']]);
        $order = $this->authorizedOrder($request, $reference);

        return response()->json(['order' => $this->orders->cancel($order->load('items.product'), $order->customer, $data['reason'])]);
    }

    public function confirmReceipt(Request $request, string $reference): JsonResponse
    {
        $order = $this->authorizedOrder($request, $reference);

        return response()->json(['order' => $this->orders->confirmReceipt($order, $order->customer)]);
    }

    /** The order for this reference, only with its matching secret token (same 404 either way, so references can't be probed). */
    private function authorizedOrder(Request $request, string $reference): Order
    {
        $token = (string) ($request->input('token') ?? $request->query('token', ''));
        $order = Order::where('reference', $reference)->where('is_guest', true)->first();
        if (! $order || ! $order->guest_token_hash || $token === '' || ! hash_equals($order->guest_token_hash, hash('sha256', $token))) {
            abort(404, 'Order not found. Open the tracking link from the device you ordered on.');
        }

        return $order;
    }
}
