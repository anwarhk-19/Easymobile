<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->boolean('is_guest')->default(false)->after('enquiry_id');
            // Secret for the guest's private tracking link (stored hashed).
            $table->string('guest_token_hash', 64)->nullable()->after('is_guest');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['is_guest', 'guest_token_hash']);
        });
    }
};
