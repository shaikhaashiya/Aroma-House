
document.addEventListener("DOMContentLoaded", () => {

    const CART_KEY = "aromaHouseCart";
    const ORDERS_KEY = "aromaHouseOrders";
    const SERVICE_KEY = "aromaHouseSelectedService";

    const cartItemsContainer = document.getElementById("cartItems");
    const subtotalElement = document.getElementById("subtotal");
    const deliveryFeeElement = document.getElementById("deliveryFee");
    const grandTotalElement = document.getElementById("grandTotal");

    const deliveryForm = document.getElementById("deliveryForm");
    const toReviewButton = document.getElementById("toReview");
    const confirmButton = document.getElementById("confirmOrder");
    const paymentInfo = document.getElementById("paymentInfo");

    let cart = [];
    let selectedService = readStorage(SERVICE_KEY, "Delivery");
    let deliveryDetails = {};
    let orderPlaced = false;
    let emptyPopupTimer;
    let emptyPopupRemoveTimer;

    // Read localStorage safely.
    function readStorage(key, fallback) {
        try {
            const value = JSON.parse(localStorage.getItem(key));
            return value ?? fallback;
        } catch {
            return fallback;
        }
    }

    // Save cart.
    async function saveCart() {
    const csrfToken = getCSRFToken();

    try {
        const response = await fetch("/cart/session/", {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": csrfToken
            },
            body: JSON.stringify({
                items: cart.map(item => ({
                    productId: item.productId || item.dbId,
                    variantId: item.variantId || null,
                    quantity: Number(item.quantity)
                }))
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Cart save failed");
        }

    } catch (error) {
        console.error("Cart save error:", error);
    }
}
async function restoreCart() {
    try {
        const response = await fetch("/cart/session/", {
            credentials: "same-origin"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error("Unable to load cart");
        }

        cart = data.items || [];

        console.log("Checkout cart restored:", cart);
console.log("Checkout Image Data:", cart.map(item => ({
    name: item.name,
    image: item.image
})));
        renderCart();

    } catch (error) {
        console.error("Checkout cart error:", error);
    }
}

    // Format prices.
    function money(amount) {
        return "₹" + Number(amount || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    // Calculate subtotal.
    function getSubtotal() {
        return cart.reduce((sum, item) => {
            return sum +
                Number(item.price || 0) *
                Number(item.quantity || 0);
        }, 0);
    }

    // Calculate delivery charges.
    function getDeliveryFee() {
        return selectedService.toLowerCase() === "delivery" &&
            cart.length > 0
            ? 40
            : 0;
    }

    // Calculate 5% tax.
    function getTax() {
        return getSubtotal() * 0.05;
    }

    // Calculate final total.
    function getTotal() {
        return getSubtotal() + getTax() + getDeliveryFee();
    }

    // =====================================
    // EMPTY CART POPUP
    // =====================================

    function showEmptyCartPopup() {

        let popup = document.querySelector(".empty-cart-popup");

        if (popup) {
            popup.remove();
        }

        clearTimeout(emptyPopupTimer);
        clearTimeout(emptyPopupRemoveTimer);

        popup = document.createElement("div");
        popup.className = "empty-cart-popup";

        popup.innerHTML = `
            <div class="empty-popup-icon"></div>
            <p>Please add your items before checkout.</p>
        `;

        document.body.appendChild(popup);

        requestAnimationFrame(() => {
            popup.classList.add("show");
        });

        emptyPopupTimer = setTimeout(() => {

            popup.classList.remove("show");

            emptyPopupRemoveTimer = setTimeout(() => {
                popup.remove();
            }, 400);

        }, 4000);
    }

    // =====================================
    // TAX ROW
    // =====================================

    const breakdown = document.querySelector(".price-breakdown");

    if (breakdown && !document.getElementById("checkoutTax")) {

        const taxRow = document.createElement("div");
        taxRow.className = "price-row";
        taxRow.id = "checkoutTaxRow";

        const label = document.createElement("span");
        label.textContent = "Tax (5%)";

        const value = document.createElement("span");
        value.id = "checkoutTax";

        taxRow.append(label, value);

        const totalRow = breakdown.querySelector(".total-row");

        if (totalRow) {
            breakdown.insertBefore(taxRow, totalRow);
        } else {
            breakdown.appendChild(taxRow);
        }
    }

    // =====================================
    // RENDER CART
    // =====================================

    function renderCart() {

        if (!cartItemsContainer) return;

        cartItemsContainer.replaceChildren();

        if (cart.length === 0) {

            if (confirmButton) {
                confirmButton.disabled = true;
            }

            if (toReviewButton) {
                toReviewButton.disabled = true;
            }

        } else {

            if (confirmButton) {
                confirmButton.disabled = false;
            }

            if (toReviewButton) {
                toReviewButton.disabled = false;
            }

            cart.forEach(item => {

                const row = document.createElement("div");
                row.className = "cart-item";

                // Product image.
                const image = document.createElement("img");
                image.src = item.image || "";
                image.alt = item.name || "Menu item";

                image.onerror = () => {
                    image.style.display = "none";
                };

                // Product information.
                const info = document.createElement("div");
                info.className = "product-info";

                const name = document.createElement("h3");
                name.textContent = item.name || "Menu item";

                const description = document.createElement("p");
                description.textContent = money(item.price) + " each";

                // Quantity controls.
                const controls = document.createElement("div");
                controls.className = "quantity-control";

                const minus = document.createElement("button");
                minus.className = "qty-btn minus";
                minus.type = "button";
                minus.textContent = "−";
                minus.setAttribute("aria-label", "Decrease quantity");

                const quantity = document.createElement("span");
                quantity.className = "quantity";
                quantity.textContent = item.quantity;

                const plus = document.createElement("button");
                plus.className = "qty-btn plus";
                plus.type = "button";
                plus.textContent = "+";
                plus.setAttribute("aria-label", "Increase quantity");

                // Decrease quantity.
                minus.addEventListener("click", () => {

                    if (orderPlaced) return;

                    item.quantity = Number(item.quantity) - 1;

                    if (item.quantity <= 0) {
                        cart = cart.filter(product =>
                            product.id !== item.id
                        );
                    }

                    saveCart();
                    renderCart();
                });

                // Increase quantity.
                plus.addEventListener("click", () => {

                    if (orderPlaced) return;

                    item.quantity = Number(item.quantity) + 1;

                    saveCart();
                    renderCart();
                });

                controls.append(minus, quantity, plus);
                info.append(name, description, controls);

                // Product total.
                const price = document.createElement("strong");
                price.className = "item-price";

                price.textContent = money(
                    Number(item.price) * Number(item.quantity)
                );

                row.append(image, info, price);
                cartItemsContainer.appendChild(row);
            });
        }

        updateTotals();
    }

    // =====================================
    // UPDATE PRICES
    // =====================================

    function updateTotals() {

        const subtotal = getSubtotal();
        const deliveryFee = getDeliveryFee();
        const tax = getTax();
        const total = getTotal();

        if (subtotalElement) {
            subtotalElement.textContent = money(subtotal);
        }

        if (deliveryFeeElement) {
            deliveryFeeElement.textContent = money(deliveryFee);
        }

        if (grandTotalElement) {
            grandTotalElement.textContent = money(total);
        }

        const taxValue = document.getElementById("checkoutTax");

        if (taxValue) {
            taxValue.textContent = money(tax);
        }

        const reviewTotal = document.getElementById("reviewTotal");

        if (reviewTotal) {
            reviewTotal.textContent = money(total);
        }

        const successTotal = document.getElementById("successTotal");

        if (successTotal) {
            successTotal.textContent = money(total);
        }
    }

    // =====================================
    // CHECKOUT STEP NAVIGATION
    // =====================================

    window.goToStep = function (stepNumber) {

        document.querySelectorAll(".checkout-step").forEach(step => {
            step.classList.remove("active");
        });

        const target = document.getElementById("step" + stepNumber);

        if (target) {
            target.classList.add("active");
        }

        document.querySelectorAll(".progress-step").forEach(step => {

            const number = Number(step.dataset.step);

            step.classList.toggle("active", number === stepNumber);
            step.classList.toggle("completed", number < stepNumber);
        });
    };

    // =====================================
    // DELIVERY FORM
    // =====================================

    if (deliveryForm) {

        deliveryForm.addEventListener("submit", event => {

            event.preventDefault();

            if (cart.length === 0) {
                showEmptyCartPopup();
                return;
            }

            if (!deliveryForm.reportValidity()) return;

            deliveryDetails = {

                fullName:
                    document.getElementById("fullName")?.value.trim() || "",

                phone:
                    document.getElementById("phone")?.value.trim() || "",

                address:
                    document.getElementById("address")?.value.trim() || "",

                city:
                    document.getElementById("city")?.value.trim() || "",

                pincode:
                    document.getElementById("pincode")?.value.trim() || "",

                instructions:
                    document.getElementById("instructions")?.value.trim() || ""
            };

            const reviewName = document.getElementById("reviewName");
            const reviewPhone = document.getElementById("reviewPhone");
            const reviewAddress = document.getElementById("reviewAddress");

            const reviewInstructions =
                document.getElementById("reviewInstructions");

            if (reviewName) {
                reviewName.textContent = deliveryDetails.fullName;
            }

            if (reviewPhone) {
                reviewPhone.textContent = deliveryDetails.phone;
            }

            if (reviewAddress) {

                reviewAddress.textContent =
                    `${deliveryDetails.address}, ` +
                    `${deliveryDetails.city}, ` +
                    `${deliveryDetails.pincode}`;
            }

            if (reviewInstructions) {

                reviewInstructions.textContent =
                    deliveryDetails.instructions
                        ? "Instructions: " + deliveryDetails.instructions
                        : "No special delivery instructions.";
            }

            window.goToStep(2);
        });
    }

    // =====================================
    // PAYMENT OPTION SELECTION
    // =====================================

    document.querySelectorAll('input[name="payment"]').forEach(input => {

        input.addEventListener("change", () => {

            document.querySelectorAll(".payment-option").forEach(option => {

                const radio = option.querySelector(
                    'input[name="payment"]'
                );

                option.classList.toggle(
                    "selected",
                    Boolean(radio && radio.checked)
                );
            });

            if (paymentInfo) {

                paymentInfo.textContent = input.value === "cod"
                    ? "Cash on Delivery is selected. Pay when your order arrives."
                    : "Online payment is demo-only. No real payment will be processed.";
            }
        });
    });

    // =====================================
    // CONTINUE TO ORDER REVIEW
    // =====================================

    if (toReviewButton) {

        toReviewButton.addEventListener("click", () => {

            if (cart.length === 0) {
                showEmptyCartPopup();
                return;
            }

            const payment = document.querySelector(
                'input[name="payment"]:checked'
            )?.value || "cod";

            if (payment === "online") {

                if (paymentInfo) {
                    paymentInfo.textContent =
                        "Online payment is not available yet. Please select Cash on Delivery.";
                }

                return;
            }

            const reviewPayment =
                document.getElementById("reviewPayment");

            if (reviewPayment) {
                reviewPayment.textContent = "Cash on Delivery";
            }

            updateTotals();
            window.goToStep(3);
        });
    }

    // =====================================
    // GET CSRF TOKEN
    // =====================================

    function getCSRFToken() {

        return deliveryForm?.querySelector(
            '[name="csrfmiddlewaretoken"]'
        )?.value || "";
    }

    // =====================================
    // CONFIRM ORDER - DJANGO DATABASE
    // =====================================

    if (confirmButton) {

        confirmButton.addEventListener("click", async () => {

            if (orderPlaced || confirmButton.disabled) return;

            if (cart.length === 0) {
                showEmptyCartPopup();
                return;
            }

            const payment = document.querySelector(
                'input[name="payment"]:checked'
            )?.value || "cod";

            if (payment !== "cod") {

                if (paymentInfo) {
                    paymentInfo.textContent =
                        "Online payment is not connected yet. Please select Cash on Delivery.";
                }

                return;
            }

            if (
                !deliveryDetails.fullName ||
                !deliveryDetails.phone ||
                !deliveryDetails.address ||
                !deliveryDetails.city ||
                !deliveryDetails.pincode
            ) {

                if (paymentInfo) {
                    paymentInfo.textContent =
                        "Please enter your delivery details first.";
                }

                window.goToStep(1);
                return;
            }

            const orderUrl = confirmButton.dataset.orderUrl;

            if (!orderUrl) {

                if (paymentInfo) {
                    paymentInfo.textContent =
                        "Order URL is missing. Please check checkout HTML.";
                }

                return;
            }

            const csrfToken = getCSRFToken();

            if (!csrfToken) {

                if (paymentInfo) {
                    paymentInfo.textContent =
                        "CSRF token is missing. Please check checkout HTML.";
                }

                return;
            }

            // Prepare order data for Django.
            const orderData = {

                name: deliveryDetails.fullName,
                phone: deliveryDetails.phone,

                address: deliveryDetails.address,
                city: deliveryDetails.city,
                pincode: deliveryDetails.pincode,

                instructions: deliveryDetails.instructions,

                payment: payment,

                items: cart.map(item => ({
                    name: item.name,
                    category: item.category || "",
                    price: Number(item.price),
                    quantity: Number(item.quantity)
                }))
            };

            // Prevent duplicate submissions.
            confirmButton.disabled = true;
            confirmButton.textContent = "Placing Order...";

            try {

                const response = await fetch(orderUrl, {

                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",
                        "X-CSRFToken": csrfToken
                    },

                    body: JSON.stringify(orderData)
                });

                const result = await response.json();

                if (!response.ok || !result.success) {

                    throw new Error(
                        result.message || "Unable to place your order."
                    );
                }

                // Database order successfully created.
                orderPlaced = true;

                const confirmedOrder = {

                    id: result.order_id,
                    date: new Date().toISOString(),
                    status: "Placed",
                    service: selectedService,
                    payment: "Cash on Delivery",
                    customer: deliveryDetails,
                    items: cart.map(item => ({ ...item })),
                    subtotal: getSubtotal(),
                    tax: getTax(),
                    deliveryFee: getDeliveryFee(),
                    total: Number(result.total)
                };

                // Keep local order history compatible.
                try {

                    const orders = readStorage(ORDERS_KEY, []);

                    orders.push(confirmedOrder);

                    localStorage.setItem(
                        ORDERS_KEY,
                        JSON.stringify(orders)
                    );

                    localStorage.setItem(
                        "aromaHouseDemoOrder",
                        JSON.stringify(confirmedOrder)
                    );

                } catch (storageError) {
                    console.error("Local order history error:", storageError);
                }

                // Clear cart only after successful database save.
                cart = [];
                saveCart();

                // Show success screen.
                document.querySelectorAll(".checkout-step").forEach(step => {
                    step.classList.remove("active");
                });

                const successStep =
                    document.getElementById("successStep");

                if (successStep) {
                    successStep.classList.add("active");
                }

                document.querySelectorAll(".progress-step").forEach(step => {
                    step.classList.add("completed");
                });

                const successTotal =
                    document.getElementById("successTotal");

                if (successTotal) {
                    successTotal.textContent = money(result.total);
                }

                console.log("Delivery order saved successfully!");
                console.log("Order ID:", result.order_id);

            } catch (error) {

                console.error("Checkout Error:", error);

                if (paymentInfo) {
                    paymentInfo.textContent =
                        error.message || "Something went wrong. Please try again.";
                }

                confirmButton.disabled = false;
                confirmButton.textContent = "Confirm Order";
            }
        });
    }

    // =====================================
    // INITIAL PAGE RENDER
    // =====================================

    restoreCart();

});

