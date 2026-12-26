<?php

namespace App\Http\Requests;

/** Guest order request: same as a signed-in order, plus a compulsory name and mobile number. */
class GuestOrderRequest extends StoreOrderRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return parent::rules() + [
            'name' => ['required', 'string', 'min:2', 'max:100'],
            'phone' => ['required', 'string', 'max:20'],
        ];
    }

    public function messages(): array
    {
        return ['phone.required' => 'Your mobile number is required so the shop can contact you.', 'name.required' => 'Please enter your name.'];
    }
}
