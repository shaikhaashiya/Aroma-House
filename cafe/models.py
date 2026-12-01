from django.conf import settings
from django.db import models


# Contact Message Model
class ContactMessage(models.Model):

    SUBJECT_CHOICES = [
        ('General Inquiry', 'General Inquiry'),
        ('Coffee Orders', 'Coffee Orders'),
        ('Feedback', 'Feedback'),
        ('Partnership', 'Partnership'),
        ('Other', 'Other'),
    ]
    user = models.ForeignKey(
    settings.AUTH_USER_MODEL,
    on_delete=models.SET_NULL,
    null=True,
    blank=True,
    related_name='contact_messages'
)
    name = models.CharField(max_length=100)
    email = models.EmailField()

    subject = models.CharField(
        max_length=100,
        choices=SUBJECT_CHOICES,
        default='General Inquiry'
    )

    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


# Order Model (Dine-in + Delivery)
class Order(models.Model):
    user = models.ForeignKey(
    settings.AUTH_USER_MODEL,
    on_delete=models.SET_NULL,
    null=True,
    blank=True,
    related_name='orders'
)
    SERVICE_CHOICES = [
        ('Dine-in', 'Dine-in'),
        ('Checkout', 'Checkout'),
    ]

    STATUS_CHOICES = [
        ('Placed', 'Placed'),
        ('Preparing', 'Preparing'),
        ('Ready', 'Ready'),
        ('Completed', 'Completed'),
        ('Cancelled', 'Cancelled'),
    ]

    name = models.CharField(max_length=100)
    phone = models.CharField(max_length=10)

    service_type = models.CharField(
        max_length=20,
        choices=SERVICE_CHOICES,
        default='Dine-in'
    )

    # Dine-in Details
    table_number = models.PositiveIntegerField(
        null=True,
        blank=True
    )

    # Delivery Details
    delivery_address = models.TextField(blank=True)
    city = models.CharField(max_length=100, blank=True)
    pincode = models.CharField(max_length=10, blank=True)

    note = models.TextField(blank=True)

    # Price Details
    subtotal = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    tax = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    total = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    payment_method = models.CharField(
        max_length=50,
        default='Pay at Table'
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='Placed'
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Order #{self.id} - {self.name}"


# Order Item Model
class OrderItem(models.Model):

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name='items'
    )

    item_name = models.CharField(max_length=150)

    category = models.CharField(
        max_length=100,
        blank=True
    )

    unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    quantity = models.PositiveIntegerField()

    line_total = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    def __str__(self):
        return f"{self.item_name} x {self.quantity}"


# Reservation Model
class Reservation(models.Model):

    SEATING_CHOICES = [
        ('Indoor', 'Indoor'),
        ('Outdoor', 'Outdoor'),
        ('Window', 'Window'),
    ]

    STATUS_CHOICES = [
        ('Pending', 'Pending'),
        ('Confirmed', 'Confirmed'),
        ('Cancelled', 'Cancelled'),
        ('Completed', 'Completed'),
    ]
    user = models.ForeignKey(
    settings.AUTH_USER_MODEL,
    on_delete=models.SET_NULL,
    null=True,
    blank=True,
    related_name='reservations'
)
    booking_reference = models.CharField(
        max_length=20,
        unique=True
    )

    name = models.CharField(max_length=100)
    phone = models.CharField(max_length=10)

    reservation_date = models.DateField()
    reservation_time = models.CharField(max_length=20)

    guests = models.PositiveSmallIntegerField()

    seating = models.CharField(
        max_length=20,
        choices=SEATING_CHOICES,
        default='Indoor'
    )

    occasion = models.CharField(
        max_length=100,
        blank=True
    )

    special_requests = models.TextField(blank=True)

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='Pending'
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.booking_reference} - {self.name}"


    
# Menu Product Model
# Menu Product Model
class MenuItem(models.Model):

    CATEGORY_CHOICES = [
        ('Coffee', 'Coffee'),
        ('Ice Cream', 'Ice Cream'),
        ('Snacks', 'Snacks'),
        ('Desserts', 'Desserts'),
    ]

    name = models.CharField(max_length=150)

    category = models.CharField(
        max_length=50,
        choices=CATEGORY_CHOICES
    )

    description = models.TextField(blank=True)

    price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    image = models.CharField(
        max_length=255,
        blank=True
    )

    tag = models.CharField(
        max_length=50,
        blank=True
    )

    rating = models.DecimalField(
        max_digits=2,
        decimal_places=1,
        default=4.5
    )

    review_count = models.PositiveIntegerField(default=0)

    is_available = models.BooleanField(default=True)

    is_featured = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


# Menu Item Variant Model
class MenuItemVariant(models.Model):

    menu_item = models.ForeignKey(
        MenuItem,
        on_delete=models.CASCADE,
        related_name='variants'
    )

    name = models.CharField(max_length=150)

    price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    is_available = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.menu_item.name} - {self.name}"

