
from django.urls import path
from . import views

urlpatterns = [
    # Normal Login
    path('login/', views.login_view, name='login'),

    # Registration
    path('register/', views.register_view, name='register'),

    # Logout
    path('logout/', views.logout_view, name='logout'),

    # Dashboard
    path('dashboard/', views.dashboard_view, name='dashboard'),

    # Forgot Password
    path('forgot-password/', views.forgot_password_view, name='forgot_password'),

    # Forgot Password OTP Verification
    path(
        'forgot-password/verify-otp/',
        views.verify_forgot_password_otp,
        name='verify_forgot_password_otp'
    ),
]