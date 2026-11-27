
document.addEventListener("DOMContentLoaded", function () {

    console.log("AROMA HOUSE CONTACT JS LOADED");

    const contactForm = document.getElementById("contactForm");
    const formStatus = document.getElementById("formStatus");

    if (!contactForm) {
        console.error("Contact form not found!");
        return;
    }

    contactForm.addEventListener("submit", function (event) {

        console.log("CONTACT FORM SUBMITTED");

        // Check form validation
        if (!contactForm.checkValidity()) {

            event.preventDefault();

            contactForm.reportValidity();

            return;
        }

        // Get form values
        const name = document.getElementById("contactName").value.trim();
        const email = document.getElementById("contactEmail").value.trim();
        const subject = document.getElementById("contactSubject").value;
        const message = document.getElementById("contactMessage").value.trim();

        // Check empty values
        if (!name || !email || !message) {

            event.preventDefault();

            if (formStatus) {
                formStatus.textContent =
                    "Please fill in all required fields.";
            }

            return;
        }

        // Debug information
        console.log("Contact Form Details");
        console.log("Name:", name);
        console.log("Email:", email);
        console.log("Subject:", subject);
        console.log("Message:", message);

        if (formStatus) {
            formStatus.textContent = "Sending your message...";
        }

        console.log("Submitting form to Django...");

        // IMPORTANT:
        // Do not use event.preventDefault() here.
        // Browser will submit the form using POST to Django.

    });

});
