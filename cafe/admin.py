from django.contrib import admin
from .models import Order, OrderItem, Reservation, ContactMessage, MenuItem ,MenuItemVariant


# Order Items inside Order
class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0


# Order Admin
@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'name',
        'phone',
        'service_type',
        'table_number',
        'city',
        'total',
        'status',
        'created_at'
    )

    list_filter = ('status', 'service_type', 'created_at')

    search_fields = (
        'name',
        'phone',
        'city',
        'pincode'
    )

    readonly_fields = ('created_at',)

    inlines = [OrderItemInline]
    list_editable = ('status',)


# Reservation Admin
@admin.register(Reservation)
class ReservationAdmin(admin.ModelAdmin):

    list_display = (
        'booking_reference',
        'name',
        'phone',
        'reservation_date',
        'reservation_time',
        'guests',
        'seating',
        'status',
        'created_at'
    )

    list_filter = (
        'status',
        'seating',
        'reservation_date',
        'created_at'
    )

    search_fields = (
        'booking_reference',
        'name',
        'phone'
    )

    list_editable = ('status',)

    ordering = ('-created_at',)


# Contact Message Admin
@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):

    list_display = (
        'name',
        'email',
        'subject',
        'created_at'
    )

    search_fields = (
        'name',
        'email',
        'subject'
    )

    list_filter = ('subject', 'created_at')

    ordering = ('-created_at',)


    # Menu Item Admin
# Menu Item Admin
@admin.register(MenuItem)
class MenuItemAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'name',
        'category',
        'price',
        'image',
        'is_available',
        'is_featured',
    )

    list_filter = (
        'category',
        'is_available',
        'is_featured',
    )

    search_fields = (
        'name',
        'category',
    )

    list_editable = (
        'is_available',
        'is_featured',
    )


# Menu Item Variant Admin
admin.site.register(MenuItemVariant)