
from django.shortcuts import render, redirect
from django.contrib.auth import login, logout
from django.contrib.auth.models import User
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import SetPasswordForm
from django.core.mail import send_mail
from django.utils import timezone
from django.contrib import messages

import secrets
import hashlib
import hmac

from .forms import CustomRegisterForm
from cafe.models import Order, Reservation, ContactMessage


# =====================================
# OTP SETTINGS
# =====================================

OTP_EXPIRY = 300
OTP_RESEND_WAIT = 60
OTP_MAX_ATTEMPTS = 5


# =====================================
# SEND OTP HELPER
# =====================================

def send_otp(request, email, purpose):

    session_key = f'{purpose}_otp'

    old_data = request.session.get(session_key)

    # Resend cooldown
    if old_data:

        elapsed = (
            timezone.now().timestamp()
            - old_data['last_sent_at']
        )

        if elapsed < OTP_RESEND_WAIT:
            return False, 'Please wait before requesting another OTP.'

    # Generate 6 digit OTP
    otp = str(secrets.randbelow(900000) + 100000)

    try:

        send_mail(
            subject='Aroma House - Your OTP',

            message=(
                f'Your Aroma House OTP is: {otp}\n\n'
                f'This OTP is valid for 5 minutes.\n'
                f'Do not share this OTP with anyone.'
            ),

            from_email=None,
            recipient_list=[email],
            fail_silently=False,
        )

    except Exception:

        return False, 'Unable to send OTP. Please try again.'

    # Store OTP hash in session
    request.session[session_key] = {

        'email': email,

        'otp_hash': hashlib.sha256(
            otp.encode()
        ).hexdigest(),

        'expires_at': (
            timezone.now().timestamp() + OTP_EXPIRY
        ),

        'last_sent_at': timezone.now().timestamp(),

        'attempts': 0,
    }

    request.session.modified = True

    return True, 'OTP sent successfully.'


# =====================================
# VERIFY OTP HELPER
# =====================================

def verify_otp(request, purpose, entered_otp):

    session_key = f'{purpose}_otp'

    data = request.session.get(session_key)

    if not data:

        return False, 'OTP session expired. Please request a new OTP.'

    # Check expiry
    if timezone.now().timestamp() > data['expires_at']:

        request.session.pop(session_key, None)

        return False, 'OTP has expired. Please request a new OTP.'

    # Maximum attempts
    if data['attempts'] >= OTP_MAX_ATTEMPTS:

        request.session.pop(session_key, None)

        return False, 'Too many incorrect attempts. Please request a new OTP.'

    # Hash entered OTP
    entered_hash = hashlib.sha256(
        entered_otp.encode()
    ).hexdigest()

    # Compare OTP securely
    if not hmac.compare_digest(
        entered_hash,
        data['otp_hash']
    ):

        data['attempts'] += 1

        request.session[session_key] = data

        request.session.modified = True

        return False, 'Incorrect OTP. Please try again.'

    return True, data['email']


# =====================================
# REGISTER
# WITHOUT OTP
# =====================================

def register_view(request):

    if request.user.is_authenticated:

        return redirect('home')

    if request.method == 'POST':

        form = CustomRegisterForm(request.POST)

        if form.is_valid():

            user = form.save()

            login(request, user)

            messages.success(
                request,
                'Your account has been created successfully!'
            )

            return redirect('home')

        else:

            messages.error(
                request,
                'Please correct the errors below.'
            )

    else:

        form = CustomRegisterForm()

    return render(
        request,
        'accounts/register.html',
        {'form': form}
    )


# =====================================
# LOGIN
# EMAIL AND PASSWORD
# =====================================

def login_view(request):

    if request.user.is_authenticated:

        return redirect('home')

    if request.method == 'POST':

        email = request.POST.get(
            'email', ''
        ).strip()

        password = request.POST.get(
            'password', ''
        )

        user = User.objects.filter(
            email__iexact=email
        ).first()

        if (
            user
            and user.check_password(password)
            and user.is_active
        ):

            login(request, user)

            messages.success(
                request,
                'Login successful!'
            )

            return redirect('home')

        messages.error(
            request,
            'Invalid email or password.'
        )

    return render(
        request,
        'accounts/login.html'
    )


# =====================================
# FORGOT PASSWORD
# SEND OTP
# =====================================

def forgot_password_view(request):

    if request.user.is_authenticated:

        return redirect('home')

    if request.method == 'POST':

        email = request.POST.get(
            'email', ''
        ).strip()

        user = User.objects.filter(
            email__iexact=email,
            is_active=True
        ).first()

        if user:

            # Clear previous verification
            request.session.pop(
                'forgot_verified',
                None
            )

            request.session.pop(
                'forgot_email',
                None
            )

            success, message = send_otp(
                request,
                user.email,
                'forgot'
            )

            if success:

                messages.success(
                    request,
                    'OTP sent to your email.'
                )

                return redirect(
                    'verify_forgot_password_otp'
                )

            messages.error(
                request,
                message
            )

        else:

            messages.error(
                request,
                'No account found with this email.'
            )

    return render(
        request,
        'accounts/forgot_password.html'
    )


# =====================================
# FORGOT PASSWORD
# VERIFY OTP AND RESET PASSWORD
# =====================================

def verify_forgot_password_otp(request):

    if request.user.is_authenticated:

        return redirect('home')

    # Check verified session
    if request.session.get('forgot_verified'):

        email = request.session.get(
            'forgot_email'
        )

        user = User.objects.filter(
            email__iexact=email,
            is_active=True
        ).first()

        if not user:

            request.session.pop(
                'forgot_verified', None
            )

            request.session.pop(
                'forgot_email', None
            )

            messages.error(
                request,
                'Account not found.'
            )

            return redirect('forgot_password')

        if request.method == 'POST':

            form = SetPasswordForm(
                user,
                request.POST
            )

            if form.is_valid():

                form.save()

                # Clear reset session
                request.session.pop(
                    'forgot_verified', None
                )

                request.session.pop(
                    'forgot_email', None
                )

                request.session.pop(
                    'forgot_otp', None
                )

                messages.success(
                    request,
                    'Password changed successfully. Please login.'
                )

                return redirect('login')

        else:

            form = SetPasswordForm(user)

        return render(
            request,
            'accounts/verify_otp.html',
            {
                'step': 'password',
                'form': form,
                'email': email,
                'purpose': 'forgot',
            }
        )

    # OTP verification process
    if request.method == 'POST':

        # Resend OTP
        if 'resend' in request.POST:

            data = request.session.get(
                'forgot_otp'
            )

            if data:

                success, message = send_otp(
                    request,
                    data['email'],
                    'forgot'
                )

                if success:

                    messages.success(
                        request,
                        message
                    )

                else:

                    messages.error(
                        request,
                        message
                    )

            else:

                messages.error(
                    request,
                    'Please request a new OTP.'
                )

                return redirect(
                    'forgot_password'
                )

            return redirect(
                'verify_forgot_password_otp'
            )

        # Entered OTP
        entered_otp = request.POST.get(
            'otp', ''
        ).strip()

        if (
            not entered_otp.isdigit()
            or len(entered_otp) != 6
        ):

            messages.error(
                request,
                'Enter a valid 6-digit OTP.'
            )

        else:

            success, result = verify_otp(
                request,
                'forgot',
                entered_otp
            )

            if success:

                request.session['forgot_verified'] = True

                request.session['forgot_email'] = result

                # OTP cannot be reused
                request.session.pop(
                    'forgot_otp', None
                )

                request.session.modified = True

                user = User.objects.get(
                    email__iexact=result
                )

                form = SetPasswordForm(user)

                return render(
                    request,
                    'accounts/verify_otp.html',
                    {
                        'step': 'password',
                        'form': form,
                        'email': result,
                        'purpose': 'forgot',
                    }
                )

            messages.error(
                request,
                result
            )

    # Check OTP session
    data = request.session.get(
        'forgot_otp'
    )

    if not data:

        messages.error(
            request,
            'Please request an OTP first.'
        )

        return redirect(
            'forgot_password'
        )

    return render(
        request,
        'accounts/verify_otp.html',
        {
            'email': data['email'],
            'purpose': 'forgot',
        }
    )


# =====================================
# LOGOUT
# =====================================

def logout_view(request):

    if request.method == 'POST':

        logout(request)

        messages.success(
            request,
            'You have been logged out successfully.'
        )

    return redirect('home')


# =====================================
# CUSTOMER DASHBOARD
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
