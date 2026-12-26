<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** GPS pin the customer shares for delivery ("Use my current location"), so the shop can open it in maps. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->decimal('delivery_lat', 10, 7)->nullable()->after('delivery_area_id');
            $table->decimal('delivery_lng', 10, 7)->nullable()->after('delivery_lat');
            $table->unsignedInteger('delivery_location_accuracy')->nullable()->after('delivery_lng'); // metres
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['delivery_lat', 'delivery_lng', 'delivery_location_accuracy']);
        });
    }
};
