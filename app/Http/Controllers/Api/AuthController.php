<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\OtpService;
use App\Support\Phone;
use Database\Seeders\PlatformSeeder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(private OtpService $otp) {}

    /**
     * Resolves the login identifier: an email address, or a mobile number when mobile sign-in is enabled
     * (Admin → Integrations → Login methods).
     *
     * @return array{0:string, 1:string} [identifier, 'phone'|'email']
     */
    private function identifier(Request $request): array
    {
        $request->validate([
            'phone' => ['nullable', 'string', 'max:20'],
            'email' => [$request->filled('phone') ? 'nullable' : 'required', 'email', 'max:150'],
        ], ['email.required' => 'Enter your email address.']);

        if ($request->filled('email')) {
            return [Str::lower(trim($request->input('email'))), 'email'];
        }
        if (! config('otp.phone_login')) {
            throw ValidationException::withMessages(['phone' => 'Sign-in with a mobile number is turned off. Please use your email address.']);
        }

        return [Phone::normalize($request->input('phone')) ?? throw ValidationException::withMessages(['phone' => 'Enter a valid 10-digit Indian mobile number.']), 'phone'];
    }

    public function sendOtp(Request $request): JsonResponse
    {
        [$id, $type] = $this->identifier($request);

        $existing = User::withTrashed()->where($type, $id)->first();
        if ($existing && $existing->isStaff()) {
            throw ValidationException::withMessages([$type => 'Staff accounts must sign in with email and password at /staff.']);
        }

        try {
            $result = $this->otp->send($id, $request->ip());
        } catch (ValidationException $e) {
            // OtpService reports problems under "phone"; show them under the field the user actually filled in.
            throw $type === 'email' ? ValidationException::withMessages(['email' => collect($e->errors())->flatten()->first()])->status($e->status) : $e;
        }
        $masked = $type === 'email' ? preg_replace('/^(.).*(@.*)$/', '$1•••$2', $id) : Phone::mask($id);

        return response()->json(['message' => 'Code sent to '.$masked, 'is_registered' => (bool) $existing, 'channel' => $type] + $result);
    }

    public function verifyOtp(Request $request): JsonResponse
    {
        [$id, $type] = $this->identifier($request);
        $data = $request->validate([
            'code' => ['required', 'digits:6'],
            'name' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', Rule::in([Role::CUSTOMER, Role::MERCHANT, Role::TECHNICIAN])],
            'mobile' => ['nullable', 'string', 'max:20'], // contact number for new accounts created by email
            'device_name' => ['nullable', 'string', 'max:60'],
        ]);
        $isNew = ! User::where($type, $id)->exists();

        // Check these before consuming the code, so a new user can fix them and retry with the same code.
        $mobile = null;
        if ($isNew) {
            if (empty($data['name'])) {
                throw ValidationException::withMessages(['name' => 'Please tell us your name to create an account.']);
            }
            if ($type === 'email') {
                $mobile = Phone::normalize($data['mobile'] ?? '') ?? throw ValidationException::withMessages(['mobile' => 'Enter your 10-digit mobile number so shops can contact you.']);
                if (User::withTrashed()->where('phone', $mobile)->exists()) {
                    // Not merged automatically: the number isn't verified, and merging would expose that account's orders.
                    throw ValidationException::withMessages(['mobile' => 'This mobile number is already registered. Sign in with the email used for it, or contact support.']);
                }
            }
        }

        try {
            $this->otp->verify($id, $data['code']);
        } catch (ValidationException $e) {
            throw ValidationException::withMessages(['code' => collect($e->errors())->flatten()->first()]);
        }

        $user = DB::transaction(function () use ($id, $type, $data, $mobile) {
            $user = User::where($type, $id)->first();
            if (! $user) {
                $user = User::create([
                    'name' => $data['name'],
                    'phone' => $type === 'phone' ? $id : $mobile,
                    'email' => $type === 'email' ? $id : null,
                    'role' => $data['role'] ?? Role::CUSTOMER,
                    'status' => User::STATUS_ACTIVE,
                ]);
                if ($user->role === Role::CUSTOMER) {
                    $user->customerProfile()->create();
                }
            }
            $verified = $type === 'email' ? ['email_verified_at' => $user->email_verified_at ?? now()] : ['phone_verified_at' => $user->phone_verified_at ?? now()];
            $user->forceFill($verified + ['last_login_at' => now()])->save();

            return $user;
        });

        if (! $user->isActive()) {
            return response()->json(['message' => 'Your account has been suspended. Please contact support.', 'code' => 'account_suspended'], 403);
        }

        $token = $user->createToken($data['device_name'] ?? 'web', [$user->role])->plainTextToken;

        return response()->json(['token' => $token, 'user' => $this->present($user)]);
    }

    /** Staff (admin / support operators) sign in with email + password. */
    public function staffLogin(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string']]);
        $user = User::where('email', $data['email'])->first();

        if (! $user || ! $user->isStaff() || ! $user->password || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => 'These credentials do not match our records.']);
        }
        if (! $user->isActive()) {
            return response()->json(['message' => 'This account is suspended.'], 403);
        }
        $user->forceFill(['last_login_at' => now()])->save();

        return response()->json(['token' => $user->createToken('staff', [$user->role])->plainTextToken, 'user' => $this->present($user)]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->present($request->user())]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['nullable', 'email', 'max:150', Rule::unique('users')->ignore($user->id)],
            'area_id' => ['nullable', 'exists:areas,id'],
            'address' => ['nullable', 'string', 'max:500'],
        ]);
        $user->update(['name' => $data['name'], 'email' => $data['email'] ?? $user->email]);
        if ($user->role === Role::CUSTOMER) {
            $user->customerProfile()->updateOrCreate(['user_id' => $user->id], ['area_id' => $data['area_id'] ?? null, 'address' => $data['address'] ?? null]);
        }

        return response()->json(['user' => $this->present($user->fresh())]);
    }

    /** Staff change their own password (needed because the default staff passwords are public). */
    public function changePassword(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isStaff(), 403, 'Only staff accounts use passwords.');
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(10)->mixedCase()->numbers()],
        ]);
        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages(['current_password' => 'Your current password is incorrect.']);
        }
        if (Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['password' => 'Choose a password different from the current one.']);
        }
        $user->forceFill(['password' => $data['password']])->save();
        // Sign out other devices that used the old password.
        $user->tokens()->where('id', '!=', $user->currentAccessToken()?->id)->delete();
        AuditLogger::log('staff.password_changed', $user, "{$user->email} changed their password");

        return response()->json(['message' => 'Password changed. Other devices have been signed out.']);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Signed out.']);
    }

    private function present(User $user): array
    {
        $user->loadMissing('customerProfile.area', 'shop:id,merchant_id,name,slug,status,rejection_reason', 'technicianProfile:id,user_id,name,slug,status,rejection_reason');

        return [
            'id' => $user->id,
            'name' => $user->name,
            'phone' => $user->phone,
            'email' => $user->email,
            'role' => $user->role,
            'status' => $user->status,
            'permissions' => $user->permissionNames(),
            'profile' => $user->customerProfile,
            'shop' => $user->shop,
            'technician' => $user->technicianProfile,
            'unread_notifications' => $user->unreadNotifications()->count(),
            'uses_default_password' => $user->isStaff() && $user->password && in_array(true, array_map(fn ($p) => Hash::check($p, $user->password), [PlatformSeeder::DEFAULT_ADMIN_PASSWORD, PlatformSeeder::DEFAULT_SUPPORT_PASSWORD]), true),
        ];
    }
}
