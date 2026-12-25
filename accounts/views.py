
import secrets
import hashlib
import hmac

from django.shortcuts import render, redirect
from django.contrib.auth import login, logout, authenticate
from django.contrib.auth.models import User
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import SetPasswordForm

import json
import urllib.request
import urllib.error
from django.utils import timezone

from django.conf import settings
from django.contrib import messages

from .forms import CustomRegisterForm
from cafe.models import Order, Reservation, ContactMessage


# =====================================
# OTP SETTINGS - FORGOT PASSWORD ONLY
# =====================================

OTP_EXPIRY = 300
OTP_RESEND_WAIT = 60
OTP_MAX_ATTEMPTS = 5


# =====================================
# SEND OTP - BREVO SMTP
# =====================================

# =====================================
# SEND OTP - BREVO API
# =====================================

def send_otp(request, email, purpose):

    session_key = f'{purpose}_otp'
    old_data = request.session.get(session_key)

    if old_data and old_data.get('email') == email:

        elapsed = timezone.now().timestamp() - old_data.get(
            'last_sent_at', 0
        )

        if elapsed < OTP_RESEND_WAIT:
            return False, 'Please wait before requesting another OTP.'

    otp = str(secrets.randbelow(900000) + 100000)

    try:
        api_key = settings.BREVO_API_KEY

        if not api_key:
            raise ValueError('BREVO_API_KEY is not configured.')

        payload = {
            'sender': {
                'name': 'Aroma House',
                'email': settings.DEFAULT_FROM_EMAIL
            },
            'to': [
                {'email': email}
            ],
            'subject': 'Aroma House - Your OTP',
            'textContent': (
                f'Your Aroma House OTP is: {otp}\n\n'
                'This OTP is valid for 5 minutes.\n'
                'Do not share this OTP with anyone.'
            )
        }

        data = json.dumps(payload).encode('utf-8')

        req = urllib.request.Request(
            'https://api.brevo.com/v3/smtp/email',
            data=data,
            headers={
                'accept': 'application/json',
                'api-key': api_key,
                'content-type': 'application/json'
            },
            method='POST'
        )

        with urllib.request.urlopen(req, timeout=20) as response:
            if response.status not in (200, 201, 202):
                raise Exception(f'Brevo API returned {response.status}')

    except urllib.error.HTTPError as e:
        error_details = e.read().decode('utf-8', errors='replace')
        print('BREVO API ERROR:', e.code, error_details)
        return False, 'Unable to send OTP. Please try again.'

    except Exception as e:
        print('BREVO API ERROR:', str(e))
        return False, 'Unable to send OTP. Please try again.'

    current_time = timezone.now().timestamp()

    request.session[session_key] = {
        'email': email,
        'otp_hash': hashlib.sha256(otp.encode()).hexdigest(),
        'expires_at': current_time + OTP_EXPIRY,
        'last_sent_at': current_time,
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

    if current_time > otp_data.get('expires_at', 0):
        request.session.pop(session_key, None)
        return False, 'OTP expired. Please request a new OTP.'

    if otp_data.get('attempts', 0) >= OTP_MAX_ATTEMPTS:
        request.session.pop(session_key, None)
        return False, 'Maximum attempts reached. Please request a new OTP.'

    if not otp.isdigit() or len(otp) != 6:

        otp_data['attempts'] += 1
        request.session[session_key] = otp_data
        request.session.modified = True

        return False, 'Please enter a valid 6-digit OTP.'

    entered_hash = hashlib.sha256(otp.encode()).hexdigest()

    if not hmac.compare_digest(
        entered_hash,
        otp_data.get('otp_hash', '')
    ):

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

            messages.success(
                request,
                'Registration successful!'
            )

            return redirect('home')

    else:
        form = CustomRegisterForm()

    return render(request, 'accounts/register.html', {
        'form': form
    })


# =====================================
# NORMAL LOGIN - USERNAME + PASSWORD
# =====================================

def login_view(request):

    if request.user.is_authenticated:
        return redirect('home')

    if request.method == 'POST':

        username = request.POST.get('username', '').strip()
        password = request.POST.get('password', '')

        # Find username without case sensitivity
        existing_user = User.objects.filter(
            username__iexact=username
        ).first()

        user = None

        if existing_user:

            # Authenticate using the actual saved username
            user = authenticate(
                request,
                username=existing_user.username,
                password=password
            )

        if user is not None:

            login(request, user)

            messages.success(
                request,
                'Login successful! Welcome to Aroma House.'
            )

            return redirect('home')

        messages.error(
            request,
            'Invalid username or password. Please try again or reset your password.'
        )

        return render(
            request,
            'accounts/login.html',
            {
                'entered_username': username
            }
        )

    return render(request, 'accounts/login.html')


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

    return render(
        request,
        'accounts/dashboard.html',
        context
    )


# =====================================
# FORGOT PASSWORD
# =====================================

def forgot_password_view(request):

    if request.method == 'POST':

        email = request.POST.get('email', '').strip()

        user = User.objects.filter(
            email__iexact=email
        ).first()

        if not user:

            messages.error(
                request,
                'No account found with this email.'
            )

            return render(
                request,
                'accounts/forgot_password.html'
            )

        success, message = send_otp(
            request,
            user.email,
            'forgot'
        )

        if success:

            request.session['forgot_user_id'] = user.id
            request.session.pop('forgot_otp_verified', None)

            messages.success(request, message)

            return redirect('verify_forgot_password_otp')

        messages.error(request, message)

    return render(
        request,
        'accounts/forgot_password.html'
    )


# =====================================
# VERIFY FORGOT PASSWORD OTP
# =====================================

def verify_forgot_password_otp(request):

    user_id = request.session.get('forgot_user_id')

    if not user_id:

        messages.error(
            request,
            'Please request a new OTP.'
        )

        return redirect('forgot_password')

    user = User.objects.filter(
        id=user_id
    ).first()

    if not user:

        request.session.pop('forgot_user_id', None)
        request.session.pop('forgot_otp', None)
        request.session.pop('forgot_otp_verified', None)

        return redirect('forgot_password')

    # =================================
    # PASSWORD RESET STEP
    # =================================

    if request.session.get('forgot_otp_verified'):

        form = SetPasswordForm(
            user,
            request.POST or None
        )

        if request.method == 'POST' and form.is_valid():

            form.save()

            request.session.pop('forgot_otp', None)
            request.session.pop('forgot_user_id', None)
            request.session.pop('forgot_otp_verified', None)

            messages.success(
                request,
                'Password changed successfully. Please login.'
            )

            return redirect('login')

        if request.method == 'POST':

            messages.error(
                request,
                'Please enter a valid new password.'
            )

        return render(
            request,
            'accounts/verify_otp.html',
            {
                'step': 'password',
                'form': form,
                'email': user.email
            }
        )

    # =================================
    # RESEND FORGOT PASSWORD OTP
    # =================================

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

        return render(
            request,
            'accounts/verify_otp.html',
            {
                'email': user.email
            }
        )

    # =================================
    # VERIFY FORGOT PASSWORD OTP
    # =================================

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

            return render(
                request,
                'accounts/verify_otp.html',
                {
                    'step': 'password',
                    'form': form,
                    'email': user.email
                }
            )

        messages.error(request, message)

    return render(
        request,
        'accounts/verify_otp.html',
        {
            'email': user.email
        }
    )
