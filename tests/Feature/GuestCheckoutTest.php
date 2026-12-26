<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use App\Services\OrderService;
use Tests\TestCase;

class GuestCheckoutTest extends TestCase
{
    private function payload($shop, $product, array $extra = []): array
    {
        return $extra + ['name' => 'Guest Buyer', 'phone' => '98450 77777', 'shop_id' => $shop->id, 'fulfilment' => 'pickup', 'items' => [['product_id' => $product->id, 'quantity' => 1]]];
    }

    public function test_guest_can_order_with_a_compulsory_phone_and_track_with_the_secret_link(): void
    {
        $shop = $this->shop();
        $p = $this->product($shop);

        $this->postJson('/api/v1/guest/orders', $this->payload($shop, $p, ['phone' => '']))->assertStatus(422)->assertJsonValidationErrors('phone');
        $this->postJson('/api/v1/guest/orders', $this->payload($shop, $p, ['phone' => '12345']))->assertStatus(422)->assertJsonValidationErrors('phone');

        $res = $this->postJson('/api/v1/guest/orders', $this->payload($shop, $p))->assertCreated()->assertJsonMissingPath('user');
        $ref = $res->json('order.reference');
        $token = $res->json('token');
        $order = Order::where('reference', $ref)->first();
        $this->assertTrue($order->is_guest);
        $this->assertSame('requested', $order->status);
        $this->assertSame('9845077777', $order->customer->phone);
        $this->assertStringContainsString('Guest order — Guest Buyer', $order->customer_note);
        $this->assertArrayNotHasKey('guest_token_hash', $order->toArray());

        // Tracking requires the token; the reference alone reveals nothing.
        $this->getJson("/api/v1/guest/orders/{$ref}")->assertNotFound();
        $this->getJson("/api/v1/guest/orders/{$ref}?token=wrong")->assertNotFound();
        $this->getJson("/api/v1/guest/orders/{$ref}?token={$token}")->assertOk()->assertJsonPath('order.reference', $ref)->assertJsonPath('can_review', false);

        // Full flow with the token: shop quotes -> guest accepts -> shop confirms/ready/handover -> guest confirms receipt.
        $svc = app(OrderService::class);
        $svc->quote($order, $shop->merchant, ['items' => [['id' => $order->items()->first()->id, 'unit_price' => 1100]]]);
        $this->postJson("/api/v1/guest/orders/{$ref}/accept", ['token' => $token])->assertOk()->assertJsonPath('order.status', 'accepted');
        $svc->confirm($order->fresh()->load('items.product'), $shop->merchant);
        $svc->markReady($order->fresh(), $shop->merchant);
        $svc->markHandedOver($order->fresh(), $shop->merchant);
        $this->postJson("/api/v1/guest/orders/{$ref}/confirm-receipt", ['token' => $token])->assertOk()->assertJsonPath('order.status', 'completed');
    }

    public function test_guest_order_appears_in_my_orders_after_signing_in_with_that_number(): void
    {
        $shop = $this->shop();
        $res = $this->postJson('/api/v1/guest/orders', $this->payload($shop, $this->product($shop)))->assertCreated();
        $code = config('otp.test_code');
        $login = $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9845077777', 'code' => $code])->assertOk();
        $this->withToken($login->json('token'))->getJson('/api/v1/orders')->assertOk()->assertJsonPath('data.0.reference', $res->json('order.reference'));
    }

    public function test_existing_customer_number_links_the_order_but_never_signs_in(): void
    {
        $shop = $this->shop();
        $existing = User::factory()->create(['phone' => '9845077777', 'name' => 'Real Owner']);
        $res = $this->postJson('/api/v1/guest/orders', $this->payload($shop, $this->product($shop)))->assertCreated();
        $this->assertSame($existing->id, Order::where('reference', $res->json('order.reference'))->value('customer_id'));
        $this->assertSame('Real Owner', $existing->fresh()->name); // guest can't rename the account
        // The guest token cannot read the account's other orders.
        $this->getJson('/api/v1/orders', ['Authorization' => 'Bearer '.$res->json('token')])->assertUnauthorized();
    }

    public function test_shop_technician_or_staff_numbers_are_refused_and_cancel_needs_a_reason(): void
    {
        $shop = $this->shop();
        $p = $this->product($shop);
        $this->postJson('/api/v1/guest/orders', $this->payload($shop, $p, ['phone' => $shop->merchant->phone]))->assertStatus(422)->assertJsonValidationErrors('phone');

        $res = $this->postJson('/api/v1/guest/orders', $this->payload($shop, $p))->assertCreated();
        $ref = $res->json('order.reference');
        $this->postJson("/api/v1/guest/orders/{$ref}/cancel", ['token' => $res->json('token')])->assertStatus(422);
        $this->postJson("/api/v1/guest/orders/{$ref}/cancel", ['token' => $res->json('token'), 'reason' => 'Changed my mind'])->assertOk()->assertJsonPath('order.status', 'cancelled');
    }
}
