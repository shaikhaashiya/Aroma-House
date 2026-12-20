from django.shortcuts import render, redirect
from django.http import JsonResponse
from django.views.decorators.http import require_POST, require_http_methods
from django.db import transaction, IntegrityError
from django.utils import timezone
from django.contrib.auth.decorators import login_required
from django.contrib.admin.views.decorators import staff_member_required
from datetime import date, timedelta
from django.db.models import Sum, Count, Avg
from django.db.models.functions import TruncDate

from decimal import Decimal, InvalidOperation
from datetime import date
import json
import re

from .models import (
    ContactMessage,
    Order,
    OrderItem,
    MenuItem,
    MenuItemVariant,
    Reservation
)


# =========================
# HOME PAGE
# =========================

def home(request):
    available_products = MenuItem.objects.filter(
        is_available=True
    ).order_by('-is_featured', 'id')

    coffee_products = available_products.filter(
        category='Coffee'
    )[:4]

    snack_products = available_products.filter(
        category='Snacks'
    )[:4]

    icecream_products = available_products.filter(
        category='Ice Cream'
    )[:4]

    return render(request, 'cafe/index.html', {
        'coffee_products': coffee_products,
        'snack_products': snack_products,
        'icecream_products': icecream_products
    })


# =========================
# MENU PAGE
# =========================

def menu(request):
    products = MenuItem.objects.filter(
        is_available=True
    ).prefetch_related('variants')

    variant_data = {}

    for product in products:
        variant_data[str(product.id)] = [
            {
                'id': variant.id,
                'name': variant.name,
                'price': str(variant.price)
            }
            for variant in product.variants.filter(is_available=True)
        ]

    return render(request, 'cafe/menu.html', {
    'products': products,
    'variant_data': variant_data,
    'is_authenticated': request.user.is_authenticated
})


# =========================
# ABOUT PAGE
# =========================

def about(request):
    return render(request, 'cafe/about.html')


# =========================
# CONTACT PAGE
# =========================

def contact(request):
    print("REQUEST METHOD:", request.method)

    if request.method == 'POST':
        print("POST DATA:", request.POST)

        name = request.POST.get('name', '').strip()
        email = request.POST.get('email', '').strip()
        subject = request.POST.get('subject', 'General Inquiry')
        message = request.POST.get('message', '').strip()

        print("NAME:", name)
        print("EMAIL:", email)
        print("MESSAGE:", message)

        if name and email and message:
            ContactMessage.objects.create(
                user=request.user if request.user.is_authenticated else None,
                name=name,
                email=email,
                subject=subject,
                message=message
            )

            print("DATA SAVED SUCCESSFULLY!")
            return redirect('contact')

        print("REQUIRED DATA IS MISSING!")

    return render(request, 'cafe/contact.html')


# =========================
# CHECKOUT PAGE
# =========================

def checkout(request):
    return render(request, 'cafe/checkout.html')


# =========================
# PLACE CHECKOUT ORDER
# =========================
@login_required
@require_POST
def place_checkout_order(request):

    if not request.user.is_authenticated:
        return JsonResponse({
            'success': False,
            'message': 'Please create or login your account.'
        }, status=401)

    try:
        data = json.loads(request.body)

        # Customer details
        name = data.get('name', '').strip()
        phone = data.get('phone', '').strip()
        address = data.get('address', '').strip()
        city = data.get('city', '').strip()
        pincode = data.get('pincode', '').strip()
        note = data.get('instructions', '').strip()
        payment = data.get('payment', 'cod')

        items = data.get('items', [])

        # Validate customer details
        if not name or not re.fullmatch(r'[6-9][0-9]{9}', phone):
            return JsonResponse({
                'success': False,
                'message': 'Please enter valid customer details.'
            }, status=400)

        if not address or not city or not re.fullmatch(r'[0-9]{6}', pincode):
            return JsonResponse({
                'success': False,
                'message': 'Please enter a valid delivery address.'
            }, status=400)

        # Only COD is currently supported
        if payment != 'cod':
            return JsonResponse({
                'success': False,
                'message': 'Online payment is not available yet. Please select Cash on Delivery.'
            }, status=400)

        if not isinstance(items, list) or not items:
            return JsonResponse({
                'success': False,
                'message': 'Your cart is empty.'
            }, status=400)

        subtotal = Decimal('0.00')
        validated_items = []

        # Validate cart items
        for item in items:

            item_name = str(item.get('name', '')).strip()
            category = str(item.get('category', '')).strip()
            quantity = item.get('quantity')

            if not item_name:
                return JsonResponse({
                    'success': False,
                    'message': 'Invalid item name.'
                }, status=400)

            if (
                not isinstance(quantity, int)
                or isinstance(quantity, bool)
                or not 1 <= quantity <= 100
            ):
                return JsonResponse({
                    'success': False,
                    'message': 'Invalid item quantity.'
                }, status=400)

            try:
                price = Decimal(str(item.get('price')))
            except (InvalidOperation, TypeError, ValueError):
                return JsonResponse({
                    'success': False,
                    'message': 'Invalid item price.'
                }, status=400)

            if not price.is_finite() or price <= 0 or price > Decimal('100000'):
                return JsonResponse({
                    'success': False,
                    'message': 'Invalid item price.'
                }, status=400)

            line_total = price * quantity
            subtotal += line_total

            validated_items.append({
                'name': item_name,
                'category': category,
                'price': price,
                'quantity': quantity,
                'line_total': line_total
            })

        # Server-side calculations
        tax = (subtotal * Decimal('0.05')).quantize(
            Decimal('0.01')
        )

        delivery_fee = Decimal('40.00')
        total = subtotal + tax + delivery_fee

        # Save order and items together
        with transaction.atomic():

            order = Order.objects.create(
                user=request.user if request.user.is_authenticated else None,
                name=name,
                phone=phone,
                service_type='Checkout',
                table_number=None,
                delivery_address=address,
                city=city,
                pincode=pincode,
                note=note,
                subtotal=subtotal,
                tax=tax,
                total=total,
                payment_method='Cash on Delivery',
                status='Placed'
            )

            for item in validated_items:
                OrderItem.objects.create(
                    order=order,
                    item_name=item['name'],
                    category=item['category'],
                    unit_price=item['price'],
                    quantity=item['quantity'],
                    line_total=item['line_total']
                )

        return JsonResponse({
            'success': True,
            'message': 'Your delivery order has been placed successfully.',
            'order_id': order.id,
            'total': str(order.total)
        }, status=201)

    except (json.JSONDecodeError, TypeError, AttributeError):
        return JsonResponse({
            'success': False,
            'message': 'Invalid order data.'
        }, status=400)

    except Exception as error:
        print("Checkout Order Error:", error)

        return JsonResponse({
            'success': False,
            'message': 'Something went wrong while placing your order.'
        }, status=500)


# =========================
# DINE-IN PAGE
# =========================

def dinein(request):
    return render(request, 'cafe/dinein.html')


# =========================
# PLACE DINE-IN ORDER
# =========================
@login_required
@require_POST
def place_dinein_order(request):

    if not request.user.is_authenticated:
        return JsonResponse({
            'success': False,
            'message': 'Please create or login your account.'
        }, status=401)

    try:
        data = json.loads(request.body)
        

        name = data.get('name', '').strip()
        phone = data.get('phone', '').strip()
        table = data.get('table')
        note = data.get('note', '').strip()
        items = data.get('items', [])

        # Customer validation
        if not name or not re.fullmatch(r'[6-9][0-9]{9}', phone):
            return JsonResponse({
                'success': False,
                'message': 'Please enter valid customer details.'
            }, status=400)

        # Table validation
        if not str(table).isdigit() or not 1 <= int(table) <= 20:
            return JsonResponse({
                'success': False,
                'message': 'Invalid table number.'
            }, status=400)

        if not isinstance(items, list) or not items:
            return JsonResponse({
                'success': False,
                'message': 'Your cart is empty.'
            }, status=400)

        subtotal = Decimal('0.00')
        validated_items = []

        # Validate order items and calculate subtotal
        for item in items:

            item_name = str(item.get('name', '')).strip()
            category = str(item.get('category', '')).strip()
            quantity = item.get('quantity')

            if not isinstance(quantity, int) or isinstance(quantity, bool):
                return JsonResponse({
                    'success': False,
                    'message': 'Invalid item quantity.'
                }, status=400)

            if not 1 <= quantity <= 100:
                return JsonResponse({
                    'success': False,
                    'message': 'Invalid item quantity.'
                }, status=400)

            if not item_name:
                return JsonResponse({
                    'success': False,
                    'message': 'Invalid item name.'
                }, status=400)

            try:
                price = Decimal(str(item.get('price')))
            except (InvalidOperation, TypeError, ValueError):
                return JsonResponse({
                    'success': False,
                    'message': 'Invalid item price.'
                }, status=400)

            if not price.is_finite() or price < 0 or price > Decimal('100000'):
                return JsonResponse({
                    'success': False,
                    'message': 'Invalid item price.'
                }, status=400)

            line_total = price * quantity
            subtotal += line_total

            validated_items.append({
                'name': item_name,
                'category': category,
                'price': price,
                'quantity': quantity,
                'line_total': line_total
            })

        # Calculate 5% GST on the server
        tax = (subtotal * Decimal('0.05')).quantize(
            Decimal('0.01')
        )

        total = subtotal + tax

        # Save order and items together
        with transaction.atomic():

            order = Order.objects.create(
                user=request.user if request.user.is_authenticated else None,
                name=name,
                phone=phone,
                service_type='Dine-in',
                table_number=int(table),
                note=note,
                subtotal=subtotal,
                tax=tax,
                total=total,
                payment_method='Pay at Table',
                status='Placed'
            )

            for item in validated_items:
                OrderItem.objects.create(
                    order=order,
                    item_name=item['name'],
                    category=item['category'],
                    unit_price=item['price'],
                    quantity=item['quantity'],
                    line_total=item['line_total']
                )

        return JsonResponse({
            'success': True,
            'message': 'Your order has been placed successfully.',
            'order_id': order.id,
            'total': str(order.total),
            'table': order.table_number
        })

    except (json.JSONDecodeError, TypeError, AttributeError):
        return JsonResponse({
            'success': False,
            'message': 'Invalid order data.'
        }, status=400)

    except Exception as error:
        print("Dine-in Order Error:", error)

        return JsonResponse({
            'success': False,
            'message': 'Something went wrong while placing your order.'
        }, status=500)


# =========================
# RESERVATION PAGE
# =========================

def reservation(request):
    return render(request, 'cafe/reservation.html')


# =========================
# PLACE RESERVATION
# =========================

@require_POST
def place_reservation(request):

    try:
        # Receive data from JavaScript
        data = json.loads(request.body)

        # Get reservation details
        reference = data.get('reference')
        name = data.get('name', '').strip()
        phone = data.get('phone', '').strip()
        reservation_date = data.get('date')
        reservation_time = data.get('time')
        guests = int(data.get('guests', 0))
        seating = data.get('seating', 'Indoor')
        occasion = data.get('occasion', '')
        special_requests = data.get('specialRequests', '')

        # Validate required fields
        if not all([
            reference,
            name,
            phone,
            reservation_date,
            reservation_time,
            guests
        ]):
            return JsonResponse({
                'success': False,
                'message': 'Please fill in all required fields.'
            }, status=400)

        # Validate phone number
        if len(phone) != 10 or not phone.isdigit() or phone[0] not in '6789':
            return JsonResponse({
                'success': False,
                'message': 'Please enter a valid phone number.'
            }, status=400)

        # Validate date
        selected_date = date.fromisoformat(reservation_date)

        if selected_date < timezone.localdate():
            return JsonResponse({
                'success': False,
                'message': 'Please select today or a future date.'
            }, status=400)

        # Validate seating
        if seating not in ['Indoor', 'Outdoor', 'Window']:
            return JsonResponse({
                'success': False,
                'message': 'Invalid seating preference.'
            }, status=400)

        # Validate guests
        if guests < 1 or guests > 10:
            return JsonResponse({
                'success': False,
                'message': 'Guest count must be between 1 and 10.'
            }, status=400)

        # Save reservation in PostgreSQL
        with transaction.atomic():

            reservation = Reservation.objects.create(
                user=request.user if request.user.is_authenticated else None,
                booking_reference=reference,
                name=name,
                phone=phone,
                reservation_date=selected_date,
                reservation_time=reservation_time,
                guests=guests,
                seating=seating,
                occasion=occasion,
                special_requests=special_requests
            )

        return JsonResponse({
            'success': True,
            'message': 'Reservation saved successfully.',
            'reference': reservation.booking_reference
        }, status=201)

    except IntegrityError:
        return JsonResponse({
            'success': False,
            'message': 'This booking reference already exists.'
        }, status=400)

    except (ValueError, TypeError, json.JSONDecodeError):
        return JsonResponse({
            'success': False,
            'message': 'Invalid reservation data.'
        }, status=400)

    except Exception as error:
        print("Reservation Error:", error)

        return JsonResponse({
            'success': False,
            'message': 'Something went wrong. Please try again.'
        }, status=500)


# =========================
# CART SESSION
# =========================

@require_http_methods(["GET", "POST"])
def cart_session(request):

    cart_key = "aroma_house_cart"

    # GET: Session se cart load karna
    if request.method == "GET":

        saved_cart = request.session.get(cart_key, [])
        cart_items = []
        valid_cart = []

        for item in saved_cart:

            try:
                product_id = int(item["productId"])
                quantity = int(item["quantity"])

                if quantity < 1 or quantity > 100:
                    continue

                product = MenuItem.objects.get(
                    id=product_id,
                    is_available=True
                )

                variant_id = item.get("variantId")

                if variant_id:

                    variant = MenuItemVariant.objects.get(
                        id=int(variant_id),
                        menu_item=product,
                        is_available=True
                    )

                    name = variant.name
                    price = variant.price
                    item_id = f"{product.id}-v{variant.id}"

                else:
                    name = product.name
                    price = product.price
                    item_id = str(product.id)

                cart_items.append({
                    "id": item_id,
                    "dbId": product.id,
                    "productId": product.id,
                    "variantId": int(variant_id) if variant_id else None,
                    "name": name,
                    "category": product.category,
                    "price": str(price),
                    "quantity": quantity,
                    "image": f"/static/{product.image.lstrip('/')}" if product.image else ""
                })

                valid_cart.append({
                    "productId": product.id,
                    "variantId": int(variant_id) if variant_id else None,
                    "quantity": quantity
                })

            except (
                MenuItem.DoesNotExist,
                MenuItemVariant.DoesNotExist,
                ValueError,
                TypeError,
                KeyError
            ):
                continue

        request.session[cart_key] = valid_cart

        return JsonResponse({
            "success": True,
            "items": cart_items
        })

    # POST: Cart ko Session mein save karna
    try:
        data = json.loads(request.body)
        items = data.get("items", [])

        if not isinstance(items, list):
            return JsonResponse({
                "success": False,
                "message": "Invalid cart data."
            }, status=400)

        saved_cart = []

        for item in items:

            product_id = int(item["productId"])
            quantity = int(item["quantity"])
            variant_id = item.get("variantId")

            if quantity < 1 or quantity > 100:
                raise ValueError

            product = MenuItem.objects.get(
                id=product_id,
                is_available=True
            )

            if variant_id:

                MenuItemVariant.objects.get(
                    id=int(variant_id),
                    menu_item=product,
                    is_available=True
                )

                variant_id = int(variant_id)

            saved_cart.append({
                "productId": product.id,
                "variantId": variant_id,
                "quantity": quantity
            })

        request.session[cart_key] = saved_cart
        request.session.modified = True

        return JsonResponse({
            "success": True,
            "message": "Cart saved successfully."
        })

    except (
        ValueError,
        TypeError,
        KeyError,
        MenuItem.DoesNotExist,
        MenuItemVariant.DoesNotExist,
        json.JSONDecodeError
    ):
        return JsonResponse({
            "success": False,
            "message": "Invalid cart items."
        }, status=400)

# =====================================
# AROMA HOUSE CUSTOM ADMIN DASHBOARD
# =====================================

@staff_member_required(login_url='/accounts/login/')
def admin_dashboard(request):

    today = timezone.localdate()
    start = today - timedelta(days=29)          # last 30 days
    days = [start + timedelta(days=i) for i in range(30)]
    labels = [d.strftime("%d %b") for d in days]

    # Cancelled orders ko revenue/analytics se bahar rakhte hain
    valid_orders = Order.objects.exclude(status__iexact='Cancelled')

    def daily(qs, aggregate):
        rows = (
            qs.filter(created_at__date__gte=start)
              .annotate(day=TruncDate('created_at'))
              .values('day')
              .annotate(v=aggregate)
        )
        data = {r['day']: float(r['v'] or 0) for r in rows}
        return [data.get(d, 0) for d in days]

    revenue_daily = daily(valid_orders, Sum('total'))
    orders_daily = daily(valid_orders, Count('id'))
    reservations_daily = daily(Reservation.objects, Count('id'))

    status_rows = Order.objects.values('status').annotate(c=Count('id')).order_by('-c')
    service_rows = valid_orders.values('service_type').annotate(c=Count('id')).order_by('-c')

    top_items = (
        OrderItem.objects
        .exclude(order__status__iexact='Cancelled')
        .values('item_name')
        .annotate(q=Sum('quantity'))
        .order_by('-q')[:5]
    )

    chart_data = {
        'labels': labels,
        'revenue': revenue_daily,
        'orders': orders_daily,
        'reservations': reservations_daily,
        'status': {
            'labels': [r['status'] for r in status_rows],
            'values': [r['c'] for r in status_rows],
        },
        'service': {
            'labels': [r['service_type'] for r in service_rows],
            'values': [r['c'] for r in service_rows],
        },
        'top_items': [
            {'name': r['item_name'], 'qty': r['q']} for r in top_items
        ],
    }

    totals = valid_orders.aggregate(revenue=Sum('total'), avg=Avg('total'))

    context = {
        'total_orders': Order.objects.count(),
        'total_reservations': Reservation.objects.count(),
        'total_customers': (
            Order.objects.exclude(user=None).values('user').distinct().count()
        ),
        'total_products': MenuItem.objects.count(),
        'total_revenue': (totals['revenue'] or 0),
        'avg_order_value': round(totals['avg'] or 0, 2),
        'pending_orders': Order.objects.filter(
            status__in=['Placed', 'Pending']
        ).count(),
        'today_orders': Order.objects.filter(created_at__date=today).count(),
        'recent_orders': Order.objects.order_by('-created_at')[:5],
        'recent_reservations': Reservation.objects.order_by('-created_at')[:5],
        'chart_data': chart_data,
    }

    return render(
        request,
        'cafe/admin/admin_dashboard.html',
        context
    )