<?php

namespace Tests\Feature;

use App\Models\Area;
use App\Models\Order;
use Tests\TestCase;

class DeliveryLocationTest extends TestCase
{
    public function test_delivery_order_stores_the_gps_pin_and_exposes_a_maps_link(): void
    {
        $shop = $this->shop();
        $shop->update(['delivery_available' => true]);
        $area = Area::first() ?? Area::create(['name' => 'Main Road', 'slug' => 'main-road', 'city' => 'Bhatkal', 'is_active' => true]);
        $payload = ['shop_id' => $shop->id, 'fulfilment' => 'delivery', 'delivery_address' => 'Near the mosque, Main Road', 'delivery_area_id' => $area->id,
            'items' => [['product_id' => $this->product($shop)->id, 'quantity' => 1]]];

        $this->actingAsUser($this->customer())->postJson('/api/v1/orders', $payload + ['delivery_lat' => 13.98]) // lat without lng
            ->assertStatus(422)->assertJsonValidationErrors('delivery_lng');

        $res = $this->postJson('/api/v1/orders', $payload + ['delivery_lat' => 13.9853141, 'delivery_lng' => 74.5571023, 'delivery_location_accuracy' => 18])->assertCreated();
        $order = Order::find($res->json('order.id'));
        $this->assertEqualsWithDelta(13.9853141, (float) $order->delivery_lat, 0.0000001);
        $this->assertSame('https://www.google.com/maps/search/?api=1&query=13.9853141,74.5571023', $order->delivery_map_url);
        $this->assertSame(18, $order->delivery_location_accuracy);

        // The shop sees the link on its order page.
        $this->actingAsUser($shop->merchant)->getJson("/api/v1/merchant/orders/{$order->id}")->assertOk()
            ->assertJsonPath('order.delivery_map_url', $order->delivery_map_url);
    }

    public function test_pickup_orders_never_keep_a_location(): void
    {
        $shop = $this->shop();
        $res = $this->actingAsUser($this->customer())->postJson('/api/v1/orders', ['shop_id' => $shop->id, 'fulfilment' => 'pickup', 'delivery_lat' => 13.9, 'delivery_lng' => 74.5,
            'items' => [['product_id' => $this->product($shop)->id, 'quantity' => 1]]])->assertCreated();
        $this->assertNull(Order::find($res->json('order.id'))->delivery_map_url);
    }
}
