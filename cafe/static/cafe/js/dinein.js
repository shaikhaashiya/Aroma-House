
/* =====================================================
   AROMA HOUSE - DINE-IN JAVASCRIPT
   Django Session Cart Version
===================================================== */

document.addEventListener("DOMContentLoaded", () => {

    /* ---------- Settings ---------- */
    const TOTAL_TABLES = 20;
    const TAX_RATE = 0.05;
    const CART_SESSION_URL = "/cart/session/";

    const $ = (id) => document.getElementById(id);
    const rupee = (n) => "₹" + Number(n || 0).toFixed(2);

    let cart = [];
    let leaving = false;

    /* ---------- CSRF Token ---------- */
    function getCSRFToken() {
        return $('dineForm')?.querySelector(
            'input[name="csrfmiddlewaretoken"]'
        )?.value || "";
    }

    /* ---------- Save Cart to Django Session ---------- */
    async function saveCart() {

        const csrfToken = getCSRFToken();

        if (!csrfToken) {
            throw new Error("Security token missing. Please refresh the page.");
        }

        const response = await fetch(CART_SESSION_URL, {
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
            throw new Error(data.message || "Unable to save cart.");
        }

        return data;
    }

    /* ---------- Restore Cart from Django Session ---------- */
    async function restoreCart() {

        try {
            const response = await fetch(CART_SESSION_URL, {
                method: "GET",
                credentials: "same-origin"
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load cart.");
            }

            cart = Array.isArray(data.items) ? data.items : [];

            renderCart();

            console.log("Dine-In cart restored from Django Session:", cart);

            if (cart.length === 0) {
                showEmptyAndLeave();
            }

        } catch (error) {
            console.error("Dine-In cart loading error:", error);
            alert("Unable to load your cart. Please refresh the page.");
        }
    }

    /* ---------- Cart Totals ---------- */
    function totals() {

        const subtotal = cart.reduce((sum, item) => {
            return sum +
                Number(item.price || 0) *
                Number(item.quantity || 0);
        }, 0);

        const tax = subtotal * TAX_RATE;

        return {
            subtotal,
            tax,
            total: subtotal + tax
        };
    }

    /* ---------- Render Cart ---------- */
    function renderCart() {

        const box = $("cartItems");

        if (!box) {
            console.error("Cart container #cartItems not found.");
            return;
        }

        box.replaceChildren();

        cart.forEach((item, index) => {

            const row = document.createElement("div");
            row.className = "cart-item";

            const img = document.createElement("img");

            if (item.image) {
                img.src = item.image;
                img.alt = item.name || "Menu item";
            } else {
                img.style.display = "none";
            }

            const info = document.createElement("div");
            info.className = "product-info";

            const h3 = document.createElement("h3");
            h3.textContent = item.name || "Menu item";

            const p = document.createElement("p");
            p.textContent = item.category || "";

            const qc = document.createElement("div");
            qc.className = "quantity-control";

            const minus = document.createElement("button");
            minus.type = "button";
            minus.className = "qty-btn";
            minus.textContent = "−";
            minus.addEventListener("click", () => changeQty(index, -1));

            const quantity = document.createElement("span");
            quantity.className = "quantity";
            quantity.textContent = item.quantity;

            const plus = document.createElement("button");
            plus.type = "button";
            plus.className = "qty-btn";
            plus.textContent = "+";
            plus.addEventListener("click", () => changeQty(index, 1));

            qc.append(minus, quantity, plus);
            info.append(h3, p, qc);

            const price = document.createElement("div");
            price.className = "item-price";
            price.textContent = rupee(
                Number(item.price) * Number(item.quantity)
            );

            row.append(img, info, price);
            box.appendChild(row);
        });

        const t = totals();

        if ($("subtotal")) {
            $("subtotal").textContent = rupee(t.subtotal);
        }

        if ($("tax")) {
            $("tax").textContent = rupee(t.tax);
        }

        if ($("taxPercent")) {
            $("taxPercent").textContent = Math.round(TAX_RATE * 100);
        }

        if ($("grandTotal")) {
            $("grandTotal").textContent = rupee(t.total);
        }
    }

    /* ---------- Change Quantity ---------- */
    async function changeQty(index, delta) {

        if (!cart[index]) return;

        const oldQuantity = Number(cart[index].quantity);

        cart[index].quantity = oldQuantity + delta;

        if (cart[index].quantity <= 0) {
            cart.splice(index, 1);
        }

        try {
            await saveCart();

            if (cart.length === 0) {
                renderCart();
                showEmptyAndLeave();
                return;
            }

            renderCart();

        } catch (error) {
            console.error("Quantity update error:", error);
            alert(error.message);
            await restoreCart();
        }
    }

    /* ---------- Empty Cart ---------- */
    function showEmptyAndLeave() {

        if (leaving) return;

        leaving = true;

        $("emptyPopup")?.classList.add("show");

        setTimeout(() => {
            window.location.href = "/menu/";
        }, 1800);
    }

    /* ---------- Table Number ---------- */
    const select = $("tableNo");

    if (!select) {
        console.error("Table selector #tableNo not found.");
        return;
    }

    for (let i = 1; i <= TOTAL_TABLES; i++) {

        const option = document.createElement("option");

        option.value = i;
        option.textContent = "Table " + i;

        select.appendChild(option);
    }

    const params = new URLSearchParams(window.location.search);

    let table =
        params.get("table") ||
        localStorage.getItem("tableNo") ||
        "";

    table =
        /^\d+$/.test(table) &&
        Number(table) >= 1 &&
        Number(table) <= TOTAL_TABLES
            ? table
            : "";

    function showTable() {

        if (table) {

            select.hidden = true;
            select.required = false;

            $("tableBadge").hidden = false;
            $("tableBadgeText").textContent = "Table " + table;
            $("chipTable").textContent = "Table " + table;

        } else {

            select.hidden = false;
            select.required = true;

            $("tableBadge").hidden = true;

            $("chipTable").textContent =
                select.value ? "Table " + select.value : "Table —";
        }
    }

    $("changeTable")?.addEventListener("click", () => {

        table = "";
        select.value = "";

        showTable();
    });

    select.addEventListener("change", () => {

        $("chipTable").textContent =
            select.value ? "Table " + select.value : "Table —";
    });

    showTable();

    function currentTable() {
        return table || select.value;
    }

    /* ---------- Phone Validation ---------- */
    $("phone")?.addEventListener("input", (event) => {

        event.target.value =
            event.target.value.replace(/\D/g, "");
    });

    /* ---------- Steps ---------- */
    window.goToStep = function (step) {

        document.querySelectorAll(".checkout-step").forEach(element => {
            element.classList.remove("active");
        });

        const targetId =
            step === "success" ? "successStep" : "step" + step;

        $(targetId)?.classList.add("active");

        const current = step === "success" ? 3 : Number(step);

        document.querySelectorAll(".progress-step").forEach(element => {

            const number = Number(element.dataset.step);

            element.classList.toggle("active", number === current);
            element.classList.toggle("completed", number < current);
        });

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    };

    /* ---------- Step 1: Review ---------- */
    $("dineForm")?.addEventListener("submit", (event) => {

        event.preventDefault();

        if (!cart.length) {
            showEmptyAndLeave();
            return;
        }

        const phone = $("phone").value.trim();

        if (!/^[6-9][0-9]{9}$/.test(phone)) {
            alert("Please enter a valid 10-digit mobile number.");
            $("phone").focus();
            return;
        }

        if (!currentTable()) {
            alert("Please select your table number.");
            return;
        }

        const note = $("note").value.trim();

        $("reviewName").textContent = $("fullName").value.trim();
        $("reviewPhone").textContent = "+91 " + phone;
        $("reviewTable").textContent = "Table " + currentTable();

        $("reviewNote").textContent =
            note ? "Note: " + note : "No note for kitchen";

        $("reviewTotal").textContent = rupee(totals().total);

        goToStep(2);
    });

    /* ---------- Place Order: Django ---------- */
    $("confirmOrder")?.addEventListener("click", async () => {

        const confirmButton = $("confirmOrder");
        const statusMessage = document.querySelector(".demo-note");

        if (!cart.length) {
            showEmptyAndLeave();
            return;
        }

        const name = $("fullName").value.trim();
        const phone = $("phone").value.trim();
        const tableNumber = currentTable();

        if (
            !name ||
            !/^[6-9][0-9]{9}$/.test(phone) ||
            !tableNumber
        ) {
            alert("Please check your customer details and table number.");
            goToStep(1);
            return;
        }

        const csrfToken = getCSRFToken();

        if (!csrfToken) {
            alert("Security token not found. Please refresh the page.");
            return;
        }

        const orderUrl = $("dineForm").dataset.orderUrl;

        if (!orderUrl) {
            alert("Order URL is missing. Please check dine-in HTML.");
            return;
        }

        const orderData = {
            name: name,
            phone: phone,
            table: tableNumber,
            note: $("note").value.trim(),

            items: cart.map(item => ({
                name: item.name,
                category: item.category || "",
                price: Number(item.price),
                quantity: Number(item.quantity)
            }))
        };

        confirmButton.disabled = true;
        confirmButton.textContent = "Placing Order...";

        try {

            const response = await fetch(orderUrl, {

                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    "X-CSRFToken": csrfToken
                },

                credentials: "same-origin",

                body: JSON.stringify(orderData)
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Unable to place your order."
                );
            }

            localStorage.setItem("tableNo", result.table);

            const shortId =
                "#" + String(result.order_id).slice(-6);

            $("successText").textContent =
                `Thank you, ${name}! Your order ${shortId} will be served at your table shortly.`;

            $("successTableLabel").textContent =
                "Table " + result.table + " • Total";

            $("successTotal").textContent = rupee(result.total);

            if (statusMessage) {
                statusMessage.textContent =
                    "Your order has been saved successfully.";
            }

            // Clear Django Session cart after successful order.
            cart = [];

            try {
                await saveCart();
            } catch (clearError) {
                console.error("Session cart clearing error:", clearError);
            }

            goToStep("success");

        } catch (error) {

            console.error("Dine-in order error:", error);

            alert(error.message || "Something went wrong. Please try again.");

        } finally {

            confirmButton.disabled = false;

            confirmButton.innerHTML =
                'Place Order <i class="fa-solid fa-check"></i>';
        }
    });

    /* ---------- Start ---------- */
    restoreCart();

});