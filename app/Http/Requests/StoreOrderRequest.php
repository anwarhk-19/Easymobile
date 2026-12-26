<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'customer';
    }

    public function rules(): array
    {
        return [
            'shop_id' => ['required', 'integer', 'exists:shops,id'],
            'enquiry_id' => ['nullable', 'integer', 'exists:enquiries,id'],
            'items' => ['required', 'array', 'min:1', 'max:10'],
            'items.*.product_id' => ['required', 'integer', 'distinct', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:20'],
            'items.*.variant' => ['nullable', 'string', 'max:100'],
            'items.*.colour' => ['nullable', 'string', 'max:60'],
            'items.*.model_note' => ['nullable', 'string', 'max:150'],
            'fulfilment' => ['required', Rule::in(['pickup', 'delivery'])],
            'delivery_address' => ['required_if:fulfilment,delivery', 'nullable', 'string', 'max:500'],
            'delivery_area_id' => ['required_if:fulfilment,delivery', 'nullable', 'integer', 'exists:areas,id'],
            // Optional GPS pin from "Use my current location" (both or neither).
            'delivery_lat' => ['nullable', 'numeric', 'between:-90,90', 'required_with:delivery_lng'],
            'delivery_lng' => ['nullable', 'numeric', 'between:-180,180', 'required_with:delivery_lat'],
            'delivery_location_accuracy' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'payment_method' => ['nullable', Rule::in(['cod', 'pickup_payment', 'upi'])],
            'customer_note' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
