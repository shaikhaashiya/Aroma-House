from django.urls import path
from . import views

urlpatterns = [
    path('', views.home, name='home'),
    path('index.html', views.home, name='home_index'),
    path('cart/session/', views.cart_session, name='cart_session'),
    path('menu/', views.menu, name='menu'),
    path('about/', views.about, name='about'),
    path('contact/', views.contact, name='contact'),
    path('checkout/', views.checkout, name='checkout'),
    path('place-checkout-order/',views.place_checkout_order,name='place_checkout_order'),
    path('dinein/', views.dinein, name='dinein'),
    path('place-dinein-order/',views.place_dinein_order,name='place_dinein_order'),
    path('reservation/', views.reservation, name='reservation'),   
    path('place-reservation/',views.place_reservation,name='place_reservation'),
    path('cafe-admin/', views.admin_dashboard, name='admin_dashboard'),
]

