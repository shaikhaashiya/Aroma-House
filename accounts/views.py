
from django.shortcuts import render, redirect
from django.contrib.auth import login, logout
from django.contrib.auth.models import User
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import AuthenticationForm, SetPasswordForm
from django.utils import timezone
from django.contrib import messages

import json
import os
import secrets
import hashlib
import hmac

from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

from .forms import CustomRegisterForm
from cafe.models import Order, Reservation, ContactMessage


# =====================================
# OTP SETTINGS
# =====================================

OTP_EXPIRY = 300
OTP_RESEND_WAIT = 60
OTP_MAX_ATTEMPTS = 5


# =====================================
# SEND OTP HELPER - RESEND API
# =====================================

def send_otp(request, email, purpose):

    session_key = f'{purpose}_otp'
    old_data = request.session.get(session_key)

    if old_data:
        elapsed = timezone.now().timestamp() - old_data['last_sent_at']

        if elapsed < OTP_RESEND_WAIT:
            return False, 'Please wait before requesting another OTP.'

    otp = str(secrets.randbelow(900000) + 100000)

    try:
        api_key = os.getenv('RESEND_API_KEY')

        if not api_key:
            raise Exception('RESEND_API_KEY is missing')

        payload = {
            'from': 'onboarding@resend.dev',
            'to': [email],
            'subject': 'Aroma House - Your OTP',
            'text': (
                f'Your Aroma House OTP is: {otp}\n\n'
                'This OTP is valid for 5 minutes.\n'
                'Do not share this OTP with anyone.'
            )
        }

        req = Request(
            'https://api.resend.com/emails',
            data=json.dumps(payload).encode('utf-8'),
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "Accept": "application/json",
                "User-Agent": "AromaHouse/1.0"
                },
            method='POST'
        )

        with urlopen(req, timeout=15) as response:
            if response.status not in (200, 201):
                raise Exception('Email sending failed')

    except HTTPError as e:
        error_details = e.read().decode('utf-8', errors='replace')
        print('RESEND HTTP ERROR:', error_details)
        return False, 'Unable to send OTP. Please try again.'

    except (URLError, Exception) as e:
        print('RESEND ERROR:', str(e))
        return False, 'Unable to send OTP. Please try again.'

    request.session[session_key] = {
        'email': email,
        'otp_hash': hashlib.sha256(otp.encode()).hexdigest(),
        'expires_at': timezone.now().timestamp() + OTP_EXPIRY,
        'last_sent_at': timezone.now().timestamp(),
        'attempts': 0,
    }

    request.session.modified = True

    return True, 'OTP sent successfully.'


# =====================================
# VERIFY OTP HELPER
# =====================================

def verify_otp(request, otp, purpose):

    session_key = f'{purpose}_otp'
    otp_data = request.session.get(session_key)

    if not otp_data:
        return False, 'OTP expired. Please request a new OTP.'

    current_time = timezone.now().timestamp()

    if current_time > otp_data['expires_at']:
        del request.session[session_key]
        request.session.modified = True
        return False, 'OTP expired. Please request a new OTP.'

    if otp_data['attempts'] >= OTP_MAX_ATTEMPTS:
        del request.session[session_key]
        request.session.modified = True
        return False, 'Maximum attempts reached. Please request a new OTP.'

    entered_hash = hashlib.sha256(otp.encode()).hexdigest()

    if not hmac.compare_digest(entered_hash, otp_data['otp_hash']):
        otp_data['attempts'] += 1
        request.session[session_key] = otp_data
        request.session.modified = True
        return False, 'Invalid OTP. Please try again.'

    return True, 'OTP verified successfully.'


# =====================================
# REGISTER
# =====================================

def register_view(request):

    if request.method == 'POST':
        form = CustomRegisterForm(request.POST)

        if form.is_valid():
            user = form.save()
            login(request, user)

            messages.success(request, 'Registration successful!')
            return redirect('home')

    else:
        form = CustomRegisterForm()

    return render(request, 'accounts/register.html', {
        'form': form
    })


# =====================================
# LOGIN
# =====================================

def login_view(request):

    if request.method == 'POST':
        form = AuthenticationForm(request, data=request.POST)

        if form.is_valid():
            user = form.get_user()
            login(request, user)

            messages.success(request, 'Login successful!')
            return redirect('home')

        messages.error(request, 'Invalid email or password.')

    else:
        form = AuthenticationForm()

    return render(request, 'accounts/login.html', {
        'form': form
    })


# =====================================
# LOGOUT
# =====================================

def logout_view(request):

    logout(request)
    return redirect('home')


# =====================================
# DASHBOARD
# =====================================

@login_required
def dashboard_view(request):

    orders = Order.objects.filter(
        user=request.user
    ).order_by('-created_at')

    reservations = Reservation.objects.filter(
        user=request.user
    ).order_by('-created_at')

    contact_messages = ContactMessage.objects.filter(
        user=request.user
    ).order_by('-created_at')

    context = {
        'orders': orders,
        'reservations': reservations,
        'contact_messages': contact_messages,
    }

    return render(request, 'accounts/dashboard.html', context)


# =====================================
# FORGOT PASSWORD
# =====================================

def forgot_password_view(request):

    if request.method == 'POST':

        email = request.POST.get('email', '').strip()

        try:
            user = User.objects.get(email__iexact=email)

        except User.DoesNotExist:
            messages.error(request, 'No account found with this email.')
            return render(request, 'accounts/forgot_password.html')

        success, message = send_otp(request, user.email, 'forgot')

        if success:
            request.session['forgot_user_id'] = user.id
            messages.success(request, message)
            return redirect('verify_forgot_password_otp')

        messages.error(request, message)

    return render(request, 'accounts/forgot_password.html')


# =====================================
# VERIFY FORGOT PASSWORD OTP
# =====================================


def verify_forgot_password_otp(request):

    user_id = request.session.get('forgot_user_id')

    if not user_id:
        messages.error(request, 'Please request a new OTP.')
        return redirect('forgot_password')

    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        request.session.pop('forgot_user_id', None)
        return redirect('forgot_password')

    # STEP 1: PASSWORD RESET
    if request.session.get('forgot_otp_verified'):

        form = SetPasswordForm(user, request.POST or None)

        if request.method == 'POST':

            if form.is_valid():
                form.save()

                request.session.pop('forgot_otp', None)
                request.session.pop('forgot_user_id', None)
                request.session.pop('forgot_otp_verified', None)

                messages.success(
                    request,
                    'Password changed successfully. Please login.'
                )

                return redirect('login')

            messages.error(
                request,
                'Please enter a valid new password.'
            )

        return render(request, 'accounts/verify_otp.html', {
            'step': 'password',
            'form': form,
            'email': user.email
        })

    # STEP 2: RESEND OTP
    if request.method == 'POST' and request.POST.get('resend'):

        success, message = send_otp(
            request,
            user.email,
            'forgot'
        )

        if success:
            messages.success(request, message)
        else:
            messages.error(request, message)

        return render(request, 'accounts/verify_otp.html', {
            'email': user.email
        })

    # STEP 3: VERIFY OTP
    if request.method == 'POST':

        otp = request.POST.get('otp', '').strip()

        success, message = verify_otp(
            request,
            otp,
            'forgot'
        )

        if success:
            request.session['forgot_otp_verified'] = True

            form = SetPasswordForm(user)

            return render(request, 'accounts/verify_otp.html', {
                'step': 'password',
                'form': form,
                'email': user.email
            })

        messages.error(request, message)

    return render(request, 'accounts/verify_otp.html', {
        'email': user.email
    })
