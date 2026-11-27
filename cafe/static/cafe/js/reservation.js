
document.addEventListener("DOMContentLoaded", () => {

    "use strict";

    console.log("Reservation JS Loaded Successfully");

    /* =========================================
       GET HTML ELEMENTS
    ========================================= */

    const reservationForm = document.getElementById("reservationForm");
    const toReviewButton = document.getElementById("toReview");
    const confirmButton = document.getElementById("confirmBooking");
    const bookingDate = document.getElementById("bookingDate");

    if (!reservationForm || !toReviewButton || !confirmButton || !bookingDate) {
        console.error("Reservation HTML elements are missing.");
        return;
    }

    let isSubmitting = false;

    /* =========================================
       SET MINIMUM RESERVATION DATE
    ========================================= */

    const today = new Date();

    const localToday = new Date(
        today.getTime() - today.getTimezoneOffset() * 60000
    ).toISOString().split("T")[0];

    bookingDate.min = localToday;


    /* =========================================
       SHOW SELECTED STEP
    ========================================= */

    window.goToStep = function (stepNumber) {

        document.querySelectorAll(".booking-step").forEach(step => {
            step.classList.remove("active");
        });

        const selectedStep = document.getElementById("step" + stepNumber);

        if (selectedStep) {
            selectedStep.classList.add("active");
        }

        document.querySelectorAll(".progress-step").forEach((step, index) => {

            step.classList.remove("active", "completed");

            if (index + 1 < stepNumber) {
                step.classList.add("completed");
            }

            if (index + 1 === stepNumber) {
                step.classList.add("active");
            }

        });

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });

    };


    /* =========================================
       FORMAT DATE
    ========================================= */

    function formatDate(dateValue) {

        if (!dateValue) return "";

        const date = new Date(dateValue + "T00:00:00");

        return date.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });

    }


    /* =========================================
       GET SELECTED SEATING
    ========================================= */

    function getSeating() {

        return document.querySelector(
            'input[name="seating"]:checked'
        )?.value || "Indoor";

    }


    /* =========================================
       UPDATE RESERVATION SUMMARY
    ========================================= */

    function updateSummary() {

        document.getElementById("summaryDate").textContent =
            bookingDate.value
                ? formatDate(bookingDate.value)
                : "Not selected";

        document.getElementById("summaryTime").textContent =
            document.getElementById("bookingTime").value || "Not selected";

        const guests = document.getElementById("guests").value;

        document.getElementById("summaryGuests").textContent =
            guests
                ? guests + (guests === "1" ? " Guest" : " Guests")
                : "Not selected";

        document.getElementById("summarySeating").textContent =
            getSeating();

    }


    /* =========================================
       UPDATE SUMMARY WHEN DETAILS CHANGE
    ========================================= */

    [
        "bookingDate",
        "bookingTime",
        "guests"
    ].forEach(id => {

        const element = document.getElementById(id);

        if (element) {
            element.addEventListener("change", updateSummary);
        }

    });


    /* =========================================
       UPDATE SEATING SELECTION
    ========================================= */

    document.querySelectorAll('input[name="seating"]').forEach(input => {

        input.addEventListener("change", () => {

            document.querySelectorAll(".seating-option").forEach(option => {
                option.classList.remove("selected");
            });

            input.closest(".seating-option")?.classList.add("selected");

            updateSummary();

        });

    });


    /* =========================================
       STEP 1: RESERVATION FORM
    ========================================= */

    reservationForm.addEventListener("submit", function (event) {

        event.preventDefault();

        if (!reservationForm.checkValidity()) {
            reservationForm.reportValidity();
            return;
        }

        if (bookingDate.value < localToday) {

            alert("Please select today or a future date.");

            bookingDate.focus();

            return;

        }

        updateSummary();

        goToStep(2);

    });


    /* =========================================
       STEP 2: REVIEW BOOKING
    ========================================= */

    toReviewButton.addEventListener("click", function () {

        const name = document.getElementById("guestName").value.trim();
        const phone = document.getElementById("guestPhone").value.trim();
        const date = bookingDate.value;
        const time = document.getElementById("bookingTime").value;
        const guests = document.getElementById("guests").value;

        if (!reservationForm.checkValidity()) {

            alert("Please complete your reservation details first.");

            goToStep(1);

            reservationForm.reportValidity();

            return;

        }

        if (!name || !phone || !date || !time || !guests) {

            alert("Please complete your reservation details first.");

            goToStep(1);

            return;

        }

        if (date < localToday) {

            alert("Please select today or a future date.");

            goToStep(1);

            return;

        }

        /* Guest Details */

        document.getElementById("reviewName").textContent =
            "Name: " + name;

        document.getElementById("reviewPhone").textContent =
            "Phone: " + phone;


        /* Reservation Details */

        document.getElementById("reviewDate").textContent =
            "Date: " + formatDate(date);

        document.getElementById("reviewTime").textContent =
            "Time: " + time;

        document.getElementById("reviewGuests").textContent =
            "Guests: " + guests;


        /* Preferences */

        document.getElementById("reviewSeating").textContent =
            "Seating: " + getSeating();

        document.getElementById("reviewOccasion").textContent =
            "Occasion: " + document.getElementById("occasion").value;

        const requests =
            document.getElementById("specialRequests").value.trim();

        document.getElementById("reviewRequests").textContent =
            "Special Requests: " + (requests || "None");

        updateSummary();

        goToStep(3);

    });


    /* =========================================
       STEP 3: CONFIRM BOOKING
       SEND DATA TO DJANGO
    ========================================= */

    confirmButton.addEventListener("click", async function () {

        console.log("Confirm Booking Button Clicked");

        if (isSubmitting) {
            return;
        }

        const booking = {

            reference: "AH" + Date.now().toString().slice(-8),

            name: document.getElementById("guestName").value.trim(),

            phone: document.getElementById("guestPhone").value.trim(),

            date: bookingDate.value,

            time: document.getElementById("bookingTime").value,

            guests: document.getElementById("guests").value,

            seating: getSeating(),

            occasion: document.getElementById("occasion").value,

            specialRequests:
                document.getElementById("specialRequests").value.trim()

        };


        /* GET DJANGO URL AND CSRF TOKEN */

        const reservationURL = reservationForm.dataset.reservationUrl;

        const csrfInput = reservationForm.querySelector(
            '[name="csrfmiddlewaretoken"]'
        );

        if (!reservationURL || !csrfInput) {

            console.error("Reservation URL or CSRF token is missing.");

            alert("Reservation configuration is missing.");

            return;

        }


        /* PREVENT MULTIPLE SUBMISSIONS */

        isSubmitting = true;

        confirmButton.disabled = true;

        const originalButtonText = confirmButton.innerHTML;

        confirmButton.textContent = "Saving Booking...";


        try {

            console.log("Sending reservation data to Django...");

            console.log("Reservation URL:", reservationURL);


            /* SEND POST REQUEST */

            const response = await fetch(reservationURL, {

                method: "POST",

                headers: {

                    "Content-Type": "application/json",

                    "X-CSRFToken": csrfInput.value

                },

                body: JSON.stringify(booking)

            });


            console.log("Django Response Status:", response.status);


            /* READ SERVER RESPONSE */

            const result = await response.json();

            console.log("Django Response:", result);


            /* CHECK RESPONSE */

            if (!response.ok || !result.success) {

                throw new Error(
                    result.message || "Unable to save reservation."
                );

            }


            /* SHOW SUCCESS DETAILS */

            document.getElementById("bookingReference").textContent =
                result.reference;

            document.getElementById("successDate").textContent =
                formatDate(booking.date);

            document.getElementById("successTime").textContent =
                booking.time;


            /* SHOW SUCCESS SCREEN */

            document.querySelectorAll(".booking-step").forEach(step => {

                step.classList.remove("active");

            });

            document.getElementById("successStep").classList.add("active");


            /* COMPLETE PROGRESS */

            document.querySelectorAll(".progress-step").forEach(step => {

                step.classList.remove("active");

                step.classList.add("completed");

            });


            window.scrollTo({

                top: 0,

                behavior: "smooth"

            });


            console.log("Reservation saved successfully!");


        } catch (error) {

            console.error("Reservation Error:", error);

            alert(
                error.message || "Something went wrong. Please try again."
            );

        } finally {

            isSubmitting = false;

            confirmButton.disabled = false;

            confirmButton.innerHTML = originalButtonText;

        }

    });


    /* =========================================
       INITIAL SUMMARY
    ========================================= */

    updateSummary();

});
