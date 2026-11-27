/* =========================================
   AROMA HOUSE - ORDER SYSTEM
========================================= */

const cart = [];
let selectedOrder = "";


// GET CSRF TOKEN
function getCookie(name) {
    let cookieValue = null;

    if (document.cookie) {
        document.cookie.split(";").forEach(cookie => {
            cookie = cookie.trim();

            if (cookie.startsWith(name + "=")) {
                cookieValue = decodeURIComponent(
                    cookie.substring(name.length + 1)
                );
            }
        });
    }

    return cookieValue;
}


// SAVE CART TO DJANGO SESSION
async function saveCartToSession() {
    const response = await fetch("/cart/session/", {
        method: "POST",
        credentials: "same-origin",
        headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": getCookie("csrftoken")
        },
        body: JSON.stringify({
            items: cart.map(item => ({
                productId: Number(item.productId),
                variantId: null,
                quantity: Number(item.quantity)
            }))
        })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Cart save failed");
    }

    return data;
}


// RESTORE CART FROM DJANGO SESSION
async function restoreCartFromSession() {
    const response = await fetch("/cart/session/", {
        method: "GET",
        credentials: "same-origin"
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error("Unable to restore cart");
    }

    cart.length = 0;

    data.items.forEach(item => {
        cart.push({
            productId: Number(item.productId),
            name: item.name,
            price: Number(item.price),
            quantity: Number(item.quantity),
            category: item.category || ""
        });
    });

    updateCart();

    console.log("Home cart restored from Django:", cart);
}


// Wait until the existing session cart is restored
const cartReady = restoreCartFromSession().catch(error => {
    console.error("Home cart restore error:", error);
});

/* =========================================
   ELEMENTS
========================================= */

const sheetOverlay = document.getElementById("sheetOverlay");
const sheetClose = document.getElementById("sheetClose");
const cartList = document.getElementById("cartList");

const sheetCount = document.getElementById("sheetCount");
const subTotal = document.getElementById("subTotal");
const taxAmount = document.getElementById("taxAmount");
const totalAmount = document.getElementById("totalAmount");

const placeOrder = document.getElementById("placeOrder");
const payError = document.getElementById("payError");

const payOptions = document.querySelectorAll(".pay-option");


/* =========================================
   FORMAT PRICE
========================================= */

function formatPrice(amount) {

    return "₹" + amount.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

}


/* =========================================
   OPEN ORDER SHEET
========================================= */

function openOrderSheet() {

    if (!sheetOverlay) return;

    sheetOverlay.classList.add("active");

    sheetOverlay.setAttribute("aria-hidden", "false");

    document.body.classList.add("sheet-open");

    updateCart();

}


/* =========================================
   CLOSE ORDER SHEET
========================================= */

function closeOrderSheet() {

    if (!sheetOverlay) return;

    sheetOverlay.classList.remove("active");

    sheetOverlay.setAttribute("aria-hidden", "true");

    document.body.classList.remove("sheet-open");

}


if (sheetClose) {

    sheetClose.addEventListener("click", closeOrderSheet);

}


/* CLOSE OUTSIDE */

if (sheetOverlay) {

    sheetOverlay.addEventListener("click", function(event) {

        if (event.target === sheetOverlay) {
            closeOrderSheet();
        }

    });

}


/* CLOSE USING ESCAPE */

document.addEventListener("keydown", function(event) {

    if (
        event.key === "Escape" &&
        sheetOverlay &&
        sheetOverlay.classList.contains("active")
    ) {

        closeOrderSheet();

    }

});


/* =========================================
   ADD PRODUCT TO CART
========================================= */

// IMPORTANT: Select all Order Now buttons
// No data-name or data-price required.

/* =========================================
   ADD PRODUCT TO CART
========================================= */

document.querySelectorAll(".coffee-card .order-btn").forEach(button => {

    button.addEventListener("click", async function(event) {

        event.preventDefault();

        try {
            // Wait for existing session cart
            await cartReady;

            const productCard = this.closest(".coffee-card");

            if (!productCard) return;

            const productId = Number(productCard.dataset.productId);

            const nameElement = productCard.querySelector("h3");
            const priceElement = productCard.querySelector(".product-price");

            if (!productId || !nameElement || !priceElement) {
                alert("Product information not found.");
                return;
            }

            const name = nameElement.textContent.trim();

            const price = Number(
                priceElement.textContent.replace(/[^\d.]/g, "")
            );

            if (!name || !Number.isFinite(price) || price <= 0) {
                alert("Invalid product details.");
                return;
            }

            // Check product using database ID
            const existingProduct = cart.find(
                item => Number(item.productId) === productId
            );

            if (existingProduct) {
                existingProduct.quantity++;
            } else {
                cart.push({
                    productId: productId,
                    name: name,
                    price: price,
                    quantity: 1
                });
            }

            // Save cart in Django Session
            await saveCartToSession();

            // Reset order selection
            selectedOrder = "";

            payOptions.forEach(option => {
                option.setAttribute("aria-checked", "false");
            });

            if (payError) {
                payError.hidden = true;
            }

            // Open existing order popup
            openOrderSheet();

        } catch (error) {
            console.error("Add to cart error:", error);
            alert("Unable to add product. Please try again.");
        }

    });

});



/* =========================================
   UPDATE CART AND INVOICE
========================================= */

function updateCart() {

    if (!cartList) return;

    cartList.innerHTML = "";

    let subtotal = 0;
    let totalItems = 0;


    if (cart.length === 0) {

        cartList.innerHTML = `
            <li class="empty-cart">
                Your cart is empty.
            </li>
        `;

    }


    cart.forEach((item, index) => {

        const itemTotal = item.price * item.quantity;

        subtotal += itemTotal;

        totalItems += item.quantity;


        const li = document.createElement("li");

        li.className = "invoice-item";

        li.innerHTML = `

            <div class="invoice-item-info">

                <strong>${item.name}</strong>

                <small>
                    ${formatPrice(item.price)} × ${item.quantity}
                </small>

                <div class="quantity-control">

                    <button type="button"
                        data-action="decrease"
                        data-index="${index}">
                        −
                    </button>

                    <span>${item.quantity}</span>

                    <button type="button"
                        data-action="increase"
                        data-index="${index}">
                        +
                    </button>

                </div>

                <button type="button"
                    class="remove-item"
                    data-action="remove"
                    data-index="${index}">
                    Remove
                </button>

            </div>

            <strong class="invoice-item-price">
                ${formatPrice(itemTotal)}
            </strong>

        `;

        cartList.appendChild(li);

    });


    // Calculate tax and total

    const tax = subtotal * 0.05;

    const total = subtotal + tax;


    // Update invoice

    if (sheetCount) {
        sheetCount.textContent = totalItems;
    }

    if (subTotal) {
        subTotal.textContent = formatPrice(subtotal);
    }

    if (taxAmount) {
        taxAmount.textContent = formatPrice(tax);
    }

    if (totalAmount) {
        totalAmount.textContent = formatPrice(total);
    }


    // Disable continue if cart is empty

    if (placeOrder) {
        placeOrder.disabled = cart.length === 0;
    }

}


/* =========================================
   QUANTITY AND REMOVE BUTTONS
========================================= */


/* =========================================
   QUANTITY AND REMOVE BUTTONS
========================================= */

if (cartList) {

    cartList.addEventListener("click", async function(event) {

        const button = event.target.closest("button[data-action]");

        if (!button) return;

        try {
            await cartReady;

            const index = Number(button.dataset.index);
            const action = button.dataset.action;

            if (!cart[index]) return;

            if (action === "increase") {
                cart[index].quantity++;
            }

            else if (action === "decrease") {
                cart[index].quantity--;

                if (cart[index].quantity <= 0) {
                    cart.splice(index, 1);
                }
            }

            else if (action === "remove") {
                cart.splice(index, 1);
            }

            updateCart();

            // Update Django Session after quantity changes
            await saveCartToSession();

        } catch (error) {
            console.error("Cart update error:", error);
            alert("Unable to update cart. Please try again.");
        }

    });

}


/* =========================================
   SELECT ORDER TYPE
========================================= */

payOptions.forEach(option => {

    option.addEventListener("click", function() {

        selectedOrder = this.dataset.pay;


        payOptions.forEach(item => {

            item.setAttribute("aria-checked", "false");

        });


        this.setAttribute("aria-checked", "true");


        if (payError) {
            payError.hidden = true;
        }

    });

});


/* =========================================
   CONTINUE TO NEXT PAGE
========================================= */


/* =========================================
   CONTINUE TO NEXT PAGE
========================================= */

if (placeOrder) {

    placeOrder.addEventListener("click", async function() {

        try {
            await cartReady;

            if (cart.length === 0) {
                alert("Please add products to your order.");
                return;
            }

            if (selectedOrder === "") {
                if (payError) {
                    payError.hidden = false;
                }
                return;
            }

            // Make sure latest cart is saved in Django Session
            await saveCartToSession();

            // Calculate final amounts
            const subtotal = cart.reduce((sum, item) => {
                return sum + (item.price * item.quantity);
            }, 0);

            const tax = subtotal * 0.05;
            const total = subtotal + tax;

            // Save order details
            const orderDetails = {
                items: cart.map(item => ({
                    name: item.name,
                    price: item.price,
                    quantity: item.quantity
                })),

                subtotal: subtotal,
                tax: tax,
                total: total,
                orderType: selectedOrder,
                orderDate: new Date().toISOString()
            };

            sessionStorage.setItem(
                "aromaOrder",
                JSON.stringify(orderDetails)
            );

            console.log("HOME CART SAVED TO DJANGO SESSION:", cart);

            // Redirect
            if (selectedOrder === "Dine-in") {
                window.location.href = "/dinein/";
            }

            else if (selectedOrder === "Checkout") {
                window.location.href = "/checkout/";
            }

        } catch (error) {
            console.error("Order save error:", error);
            alert("Unable to save your order. Please try again.");
        }

    });

}




/* =========================================
   WAVE SCROLL EFFECT
========================================= */

const wave = document.querySelector(".wave");

if (wave) {

    window.addEventListener("scroll", function() {

        wave.style.transform =
            `translateY(${window.scrollY * 0.08}px)`;

    }, { passive: true });

}


/* =========================================
   SMOOTH NAVIGATION
========================================= */

const navLinks = document.querySelectorAll(
    '.navbar a[href^="#"], .footer-links a[href^="#"]'
);

navLinks.forEach(link => {

    link.addEventListener("click", function(event) {

        const targetId = this.getAttribute("href");

        if (targetId === "#") {

            event.preventDefault();

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });

            return;

        }

        const target = document.querySelector(targetId);

        if (target) {

            event.preventDefault();

            target.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        }

    });

});


/* =========================================
   SCROLL REVEAL
========================================= */

const revealElements = document.querySelectorAll(
    ".products-heading, .coffee-card, .coffee-banner"
);

if ("IntersectionObserver" in window) {

    const observer = new IntersectionObserver(

        function(entries) {

            entries.forEach(entry => {

                if (entry.isIntersecting) {

                    entry.target.classList.add("show");

                    observer.unobserve(entry.target);

                }

            });

        },

        {
            threshold: 0.1
        }

    );


    revealElements.forEach(element => {

        observer.observe(element);

    });

}

else {

    revealElements.forEach(element => {

        element.classList.add("show");

    });

}


/* =========================================
   LOGO - BACK TO TOP
========================================= */

const logo = document.querySelector(".logo");

if (logo) {

    logo.addEventListener("click", function(event) {

        event.preventDefault();

        window.scrollTo({

            top: 0,

            behavior: "smooth"

        });

    });

}
// AROMA HOUSE SEARCH BUTTON

const searchForm = document.querySelector(".top-search .search-box");

if (searchForm) {
    searchForm.addEventListener("submit", function(event) {
        event.preventDefault();

        const searchInput = searchForm.querySelector("input");
        const searchValue = searchInput.value.trim().toLowerCase();

        if (!searchValue) {
            searchInput.focus();
            return;
        }

        const products = document.querySelectorAll(".coffee-card");

        let foundProduct = null;

        products.forEach(product => {
            product.classList.remove("search-highlight");

            const name = product.querySelector("h3")?.textContent.toLowerCase() || "";
            const description = product.querySelector(".product-info p")?.textContent.toLowerCase() || "";

            if (!foundProduct &&
                (name.includes(searchValue) || description.includes(searchValue))) {
                foundProduct = product;
            }
        });

        if (foundProduct) {
            foundProduct.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });

            foundProduct.classList.add("search-highlight");

            setTimeout(() => {
                foundProduct.classList.remove("search-highlight");
            }, 3000);

        } else {
            alert("Sorry! No matching dish found.");
        }
    });
}