/* =====================================================
   AROMA HOUSE - MENU PAGE JAVASCRIPT
   DJANGO VERSION
   Save at: cafe/static/cafe/js/menu.js
===================================================== */

console.log("Aroma House menu.js loaded");

/* =====================================================
   QR TABLE NUMBER
===================================================== */

(function saveTableFromQR() {
    const table = new URLSearchParams(window.location.search).get("table");

    if (table && /^\d+$/.test(table)) {
        try {
            localStorage.setItem("tableNo", table);
        } catch (error) {}
    }
})();


function initMenuPage() {
    "use strict";

    /* =====================================================
       SETTINGS
    ===================================================== */

    const TAX_RATE = 0.05;

    const CART_KEY = "aromaHouseCart";
    const FAVOURITES_KEY = "aromaHouseFavourites";
    const DINE_IN_KEY = "aromaHouseDineIn";

    const THUMB_PARAMS =
        "?auto=format&fit=crop&crop=entropy&w=160&h=160&q=80";

    const PAGE_URLS = {
        dinein: "/dinein/",
        checkout: "/checkout/",
        ...(window.AROMA_URLS || {})
    };


    /* =====================================================
       HELPERS
    ===================================================== */

    const $ = (selector, root = document) =>
        root.querySelector(selector);

    const $$ = (selector, root = document) =>
        [...root.querySelectorAll(selector)];


    function escapeHtml(text) {
        return String(text).replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }


    function formatPrice(amount) {
        return "₹" + Number(amount || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }


    function readStorage(key, fallback) {
        try {
            const value = JSON.parse(localStorage.getItem(key));
            return value ?? fallback;
        } catch (error) {
            return fallback;
        }
    }


    function writeStorage(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (error) {}
    }


    /* =====================================================
       ELEMENTS
    ===================================================== */

    const productGrid = $(".product-grid");
    const productCards = $$(".product-card");

    const categoryButtons = $$(".categories .category");

    const searchInput = $('.search-box input[type="search"]');

    const menuTotal = $(".menu-total");
    const emptyState = $("#emptyState");

    const filterButton = $("#filterBtn");
    const filterPanel = $("#filterPanel");
    const filterBadge = $("#filterBadge");

    const filterClose = $("#filterClose");
    const filterReset = $("#filterReset");
    const filterApply = $("#filterApply");

    const sortSelect = $("#sortSelect");
    const priceSelect = $("#priceSelect");
    const ratingSelect = $("#ratingSelect");

    const cartBar = $("#cartBar");
    const cartBarImage = $("#cbImage");
    const cartBarCount = $("#cbCount");
    const cartBarTotal = $("#cbTotal");

    const sheetOverlay = $("#sheetOverlay");
    const sheetClose = $("#sheetClose");

    const sheetCount = $("#sheetCount");
    const cartList = $("#cartList");

    const subTotalElement = $("#subTotal");
    const taxElement = $("#taxAmount");
    const totalElement = $("#totalAmount");

    const placeOrderButton = $("#placeOrder");

    const navCartCount = $("#navCartCount");
    const topCartCount = $("#topCartCount");

    const toast = $("#toast");

    const sheetForm = $("#sheetForm");
    const payOptions = $("#payOptions");
    const authRequiredMessage = $("#authRequiredMessage");
    console.log("Login Status:", window.AROMA_AUTH?.isAuthenticated);
    console.log("Auth Message Element:", authRequiredMessage);

    const orderSuccess = $("#orderSuccess");
    const orderSuccessDone = $("#osDone");

    const dineInButton = $("#dineInBtn");


    /* =====================================================
       DJANGO DATABASE VARIANTS

       menu.html mein window.AROMA_VARIANTS
       pehle define hona zaroori hai.
    ===================================================== */

    const VARIANT_DATA = window.AROMA_VARIANTS || {};

    const variantOverlay = $("#variantOverlay");
    const variantClose = $("#variantClose");
    const variantTitle = $("#variantTitle");
    const variantOptions = $("#variantOptions");
    const variantAdd = $("#variantAdd");

    let variantProduct = null;
    let variantList = [];
    let variantIndex = 0;
    let variantSourceButton = null;


    /* =====================================================
       STATE
    ===================================================== */

    const state = {
        category: "all",
        search: "",
        sort: "default",
        price: "all",
        rating: "all"
    };

    const cart = new Map();

    let favourites = readStorage(FAVOURITES_KEY, []);

    let selectedType = null;

    let dineInMode = readStorage(DINE_IN_KEY, false) === true;

    let filterCategoryButtons = [];


    /* =====================================================
       TOAST
    ===================================================== */

    let toastTimer;

    function showToast(message) {
        if (!toast) return;

        toast.textContent = message;
        toast.classList.add("show");

        clearTimeout(toastTimer);

        toastTimer = setTimeout(() => {
            toast.classList.remove("show");
        }, 2200);
    }


    /* =====================================================
       PRODUCT DETAILS
    ===================================================== */

    function getProductDetails(card) {
        if (!card) return null;

        const name = $("h3", card)?.textContent.trim();

        const price = Number(
            ($(".price", card)?.textContent || "").replace(/[^0-9.]/g, "")
        );

        const source =
            $(".product-image img", card)?.getAttribute("src") || "";

        const dbId = Number(card.dataset.id);

        if (
            !name ||
            !Number.isFinite(price) ||
            !Number.isInteger(dbId) ||
            dbId <= 0
        ) {
            return null;
        }

        let thumbnail = "";

        if (source) {
            thumbnail = source.includes("images.unsplash.com")
                ? source.split("?")[0] + THUMB_PARAMS
                : source;
        }

        return {
            id: name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, ""),

            dbId,
            productId: dbId,
            variantId: null,

            name,
            price,
            image: thumbnail,
            category: card.dataset.category || ""
        };
    }


    /* =====================================================
       ORIGINAL PRODUCT ORDER / PRICE / RATING
    ===================================================== */

    productCards.forEach((card, index) => {
        card.dataset.index = index;

        card.dataset.price = Number(
            ($(".price", card)?.textContent || "0")
                .replace(/[^0-9.]/g, "")
        );

        card.dataset.rating = parseFloat(
            ($(".rating", card)?.textContent || "0")
                .replace("★", "")
                .trim()
        ) || 0;
    });


    /* =====================================================
       CATEGORY FILTER
    ===================================================== */

    function countInCategory(category) {
        return category === "all"
            ? productCards.length
            : productCards.filter(
                card => card.dataset.category === category
            ).length;
    }


    function setupFilterCategories() {
        filterCategoryButtons = $$("#filterCategories .fp-cat");

        filterCategoryButtons.forEach(option => {
            const count = $("span", option);

            if (count) {
                count.textContent = countInCategory(option.dataset.filter);
            }

            option.addEventListener("click", () => {
                setCategory(option.dataset.filter);
            });
        });
    }


    function setCategory(category) {
        state.category = category;

        categoryButtons.forEach(chip => {
            chip.classList.toggle(
                "active",
                chip.dataset.filter === category
            );
        });

        filterCategoryButtons.forEach(option => {
            const selected = option.dataset.filter === category;

            option.classList.toggle("active", selected);

            option.setAttribute(
                "aria-checked",
                String(selected)
            );
        });

        applyFilters();
    }


    categoryButtons.forEach(chip => {
        chip.addEventListener("click", () => {
            setCategory(chip.dataset.filter);
        });
    });


    /* =====================================================
       PRICE FILTER
    ===================================================== */

    function matchesPrice(price) {
        switch (state.price) {
            case "under-100":
                return price < 100;

            case "100-150":
                return price >= 100 && price <= 150;

            case "150-200":
                return price > 150 && price <= 200;

            case "over-200":
                return price > 200;

            default:
                return true;
        }
    }


    /* =====================================================
       SORT PRODUCTS
    ===================================================== */

    function applySort() {
        if (!productGrid) return;

        const cards = $$(".product-card", productGrid);

        cards.sort((a, b) => {
            const byIndex = Number(a.dataset.index) -
                Number(b.dataset.index);

            switch (state.sort) {
                case "price-asc":
                    return Number(a.dataset.price) -
                        Number(b.dataset.price) || byIndex;

                case "price-desc":
                    return Number(b.dataset.price) -
                        Number(a.dataset.price) || byIndex;

                case "rating-desc":
                    return Number(b.dataset.rating) -
                        Number(a.dataset.rating) || byIndex;

                case "name-asc":
                    return $("h3", a).textContent.localeCompare(
                        $("h3", b).textContent
                    );

                default:
                    return byIndex;
            }
        });

        cards.forEach(card => productGrid.appendChild(card));
    }


    /* =====================================================
       FILTER BADGE
    ===================================================== */

    function updateFilterBadge() {
        if (!filterBadge) return;

        const active = [
            state.category !== "all",
            state.sort !== "default",
            state.price !== "all",
            state.rating !== "all"
        ].filter(Boolean).length;

        filterBadge.textContent = active;

        filterBadge.style.display = active ? "" : "none";
    }


    /* =====================================================
       APPLY ALL FILTERS
    ===================================================== */

    function applyFilters() {
        const term = state.search.trim().toLowerCase();

        let visibleCount = 0;

        productCards.forEach(card => {
            const matchesCategory =
                state.category === "all" ||
                card.dataset.category === state.category;

            const matchesSearch =
                term === "" ||
                card.textContent.toLowerCase().includes(term);

            const matchesRating =
                state.rating === "all" ||
                Number(card.dataset.rating) >= Number(state.rating);

            const visible =
                matchesCategory &&
                matchesSearch &&
                matchesRating &&
                matchesPrice(Number(card.dataset.price));

            card.hidden = !visible;

            if (visible) visibleCount++;
        });

        if (menuTotal) {
            menuTotal.textContent =
                `${visibleCount} ${
                    visibleCount === 1
                        ? "delicious choice"
                        : "delicious choices"
                }`;
        }

        if (filterApply) {
            filterApply.textContent =
                `Show ${visibleCount} ${
                    visibleCount === 1 ? "item" : "items"
                }`;
        }

        if (emptyState) {
            emptyState.style.display =
                visibleCount === 0 ? "block" : "none";
        }

        updateFilterBadge();
    }


    /* =====================================================
       SEARCH
    ===================================================== */

    searchInput?.addEventListener("input", () => {
        state.search = searchInput.value;
        applyFilters();
    });


    /* =====================================================
       SORT / PRICE / RATING EVENTS
    ===================================================== */

    sortSelect?.addEventListener("change", () => {
        state.sort = sortSelect.value;
        applySort();
        applyFilters();
    });

    priceSelect?.addEventListener("change", () => {
        state.price = priceSelect.value;
        applyFilters();
    });

    ratingSelect?.addEventListener("change", () => {
        state.rating = ratingSelect.value;
        applyFilters();
    });


    /* =====================================================
       RESET FILTERS
    ===================================================== */

    filterReset?.addEventListener("click", () => {
        state.sort = "default";
        state.price = "all";
        state.rating = "all";

        if (sortSelect) sortSelect.value = "default";
        if (priceSelect) priceSelect.value = "all";
        if (ratingSelect) ratingSelect.value = "all";

        applySort();
        setCategory("all");
    });


    /* =====================================================
       FILTER PANEL
    ===================================================== */

    function setFilterPanel(open) {
        if (!filterPanel || !filterButton) return;

        filterPanel.classList.toggle("open", open);

        filterButton.setAttribute(
            "aria-expanded",
            String(open)
        );
    }


    filterButton?.addEventListener("click", () => {
        setFilterPanel(!filterPanel.classList.contains("open"));
    });

    filterClose?.addEventListener("click", () => {
        setFilterPanel(false);
    });

    filterApply?.addEventListener("click", () => {
        setFilterPanel(false);
    });

    document.addEventListener("click", event => {
        if (!event.target.closest(".filter-wrap")) {
            setFilterPanel(false);
        }
    });
  
        /* =====================================================
       CART - LOCAL STORAGE
    ===================================================== */
         
/* =====================================================
   CART - DJANGO SESSION
===================================================== */

const CART_SESSION_URL =
    (window.AROMA_URLS && window.AROMA_URLS.cartSession) ||
    "/cart/session/";

let cartSessionReady = false;

let cartSaveQueue = Promise.resolve();


/* CSRF TOKEN */

function getCsrfToken() {
    const cookie = document.cookie
        .split("; ")
        .find(row => row.startsWith("csrftoken="));

    return cookie
        ? decodeURIComponent(cookie.split("=")[1])
        : "";
}


/* SAVE CART IN DJANGO SESSION */

function saveCart() {

    if (!cartSessionReady) {
        return Promise.resolve();
    }

    const items = [...cart.values()].map(item => ({
        productId: Number(item.productId || item.dbId),

        variantId: item.variantId
            ? Number(item.variantId)
            : null,

        quantity: Number(item.quantity)
    }));

    cartSaveQueue = cartSaveQueue.then(async () => {

        const response = await fetch(CART_SESSION_URL, {
            method: "POST",

            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": getCsrfToken()
            },

            body: JSON.stringify({ items })
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || "Cart could not be saved."
            );
        }

    }).catch(error => {

        console.error("Cart Session Save Error:", error);

        showToast("Unable to save cart. Please try again.");

    });

    return cartSaveQueue;
}


/* RESTORE CART FROM DJANGO SESSION */

async function restoreCart() {

    try {

        const response = await fetch(CART_SESSION_URL, {
            method: "GET",

            headers: {
                "Accept": "application/json"
            }
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || "Unable to load saved cart."
            );
        }

        cart.clear();

        (result.items || []).forEach(item => {

            const productCard = productCards.find(card =>
                Number(card.dataset.id) === Number(item.productId)
            );

            const productDetails = getProductDetails(productCard);

            const productId = Number(item.productId);

            const variantId = item.variantId
                ? Number(item.variantId)
                : null;

            const cartId = String(item.id);

            cart.set(cartId, {

                id: cartId,

                dbId: Number(item.dbId || productId),

                productId,

                variantId,

                name: item.name,

                price: Number(item.price),

                quantity: Number(item.quantity),

                image: productDetails?.image || "",

                category: item.category || ""

            });

        });

        cartSessionReady = true;

        renderCart();

        console.log("Cart restored from Django Session");

    } catch (error) {

        console.error("Cart Session Load Error:", error);

        showToast("Unable to load your saved cart.");

    }
}


/* CART QUANTITY */

function getCartQuantity() {

    return [...cart.values()].reduce(
        (sum, item) => sum + Number(item.quantity || 0),
        0
    );
}


/* CART SUBTOTAL */

function getCartSubtotal() {

    return [...cart.values()].reduce(
        (sum, item) =>
            sum + Number(item.price) * Number(item.quantity),
        0
    );
}

    /* =====================================================
       ADD TO CART
    ===================================================== */

    function addToCart(product) {
        const existing = cart.get(product.id);

        if (existing) {
            existing.quantity += 1;
        } else {
            cart.set(product.id, {
                ...product,
                quantity: 1
            });
        }

        renderCart();
    }


    /* =====================================================
       CHANGE QUANTITY
    ===================================================== */

    function changeQuantity(id, change) {
        const item = cart.get(id);

        if (!item) return;

        item.quantity += change;

        if (item.quantity <= 0) {
            cart.delete(id);
        }

        renderCart();
    }


    /* =====================================================
       RENDER CART
    ===================================================== */

    function renderCart() {
        const items = [...cart.values()];

        const subtotal = getCartSubtotal();

        const tax = subtotal * TAX_RATE;

        const quantity = getCartQuantity();


        /* CART ITEMS */

        if (cartList) {
            cartList.innerHTML = items.map(item => `
                <li class="invoice-item">

                    <img
                        src="${escapeHtml(item.image)}"
                        alt="${escapeHtml(item.name)}"
                    >

                    <div class="ii-info">

                        <strong>
                            ${escapeHtml(item.name)}
                        </strong>

                        <span class="ii-price">
                            ${formatPrice(item.price * item.quantity)}
                        </span>

                        <div class="ii-qty">

                            <button
                                type="button"
                                data-dec="${escapeHtml(item.id)}"
                                aria-label="Decrease quantity"
                            >−</button>

                            <b>${item.quantity}</b>

                            <button
                                type="button"
                                data-inc="${escapeHtml(item.id)}"
                                aria-label="Increase quantity"
                            >+</button>

                        </div>

                    </div>

                    <button
                        type="button"
                        class="ii-remove"
                        data-remove="${escapeHtml(item.id)}"
                        aria-label="Remove ${escapeHtml(item.name)}"
                    >×</button>

                </li>
            `).join("");
        }


        /* BILL */

        if (sheetCount) {
            sheetCount.textContent = quantity;
        }

        if (subTotalElement) {
            subTotalElement.textContent = formatPrice(subtotal);
        }

        if (taxElement) {
            taxElement.textContent = formatPrice(tax);
        }

        if (totalElement) {
            totalElement.textContent = formatPrice(subtotal + tax);
        }


        /* CART COUNTERS */

        [navCartCount, topCartCount].forEach(counter => {
            if (!counter) return;

            counter.textContent = quantity;

            counter.style.display = quantity ? "" : "none";
        });


        /* CONTINUE BAR */

        if (cartBar) {
            if (items.length > 0) {
                const last = items[items.length - 1];

                if (cartBarImage) {
                    cartBarImage.src = last.image;
                    cartBarImage.alt = last.name;
                }

                if (cartBarCount) {
                    cartBarCount.textContent =
                        `${quantity} ${quantity === 1 ? "item" : "items"} added`;
                }

                if (cartBarTotal) {
                    cartBarTotal.textContent = formatPrice(subtotal);
                }

                cartBar.classList.add("show");

            } else {
                cartBar.classList.remove("show");
                closeSheet();
            }
        }

        saveCart();
    }


    /* =====================================================
       VARIANT PICKER
    ===================================================== */

    function slugify(text) {
        return String(text)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
    }


    function selectVariant(index) {
        variantIndex = index;

        $$(".pay-option", variantOptions).forEach((option, i) => {
            const selected = i === index;

            option.classList.toggle("active", selected);

            option.setAttribute(
                "aria-checked",
                String(selected)
            );
        });

        if (variantAdd && variantList[index]) {
            variantAdd.textContent =
                `Add to Cart · ${formatPrice(variantList[index].price)}`;
        }
    }


    function openVariantPicker(product, sourceButton) {
        const raw = VARIANT_DATA[product.dbId];

        /* Database variants available nahi hain */

        if (!raw || raw.length === 0) {
            addToCart(product);

            showToast(`${product.name} added`);

            return;
        }

        if (!variantOverlay || !variantOptions) {
            showToast("Variant picker is not available");

            return;
        }


        variantProduct = product;

        variantSourceButton = sourceButton || null;


        /* DATABASE VARIANTS */

        variantList = raw.map(variant => ({
            id: Number(variant.id),

            name: variant.name,

            price: Number(variant.price)
        }));


        variantTitle.textContent =
            `Choose your ${product.name}`;


        /* VARIANT HTML */

        variantOptions.innerHTML = variantList.map(
            (variant, index) => `
                <button
                    class="pay-option"
                    type="button"
                    role="radio"
                    data-variant="${index}"
                    aria-checked="false"
                >

                    <span class="po-dot"></span>

                    <span class="po-text">
                        <strong>
                            ${escapeHtml(variant.name)}
                        </strong>
                    </span>

                    <span class="var-price">
                        ${formatPrice(variant.price)}
                    </span>

                </button>
            `
        ).join("");


        selectVariant(0);

        variantOverlay.classList.add("show");

        document.body.classList.add("sheet-open");
    }


    function closeVariantPicker() {
        variantOverlay?.classList.remove("show");

        document.body.classList.remove("sheet-open");

        variantProduct = null;

        variantList = [];

        variantIndex = 0;

        variantSourceButton = null;
    }


    /* SELECT VARIANT */

    variantOptions?.addEventListener("click", event => {
        const option = event.target.closest("[data-variant]");

        if (!option) return;

        selectVariant(Number(option.dataset.variant));
    });


    /* ADD SELECTED VARIANT */

    variantAdd?.addEventListener("click", () => {
        if (!variantProduct) return;

        const chosen = variantList[variantIndex];

        if (!chosen) return;

        const button = variantSourceButton;

        addToCart({
            ...variantProduct,

            id: `${variantProduct.dbId}-v${chosen.id}`,

            dbId: variantProduct.dbId,

            productId: variantProduct.dbId,

            variantId: chosen.id,

            name: chosen.name,

            price: chosen.price
        });


        closeVariantPicker();

        showToast(`${chosen.name} added`);


        if (button) {
            const originalText =
                button.dataset.label || button.textContent;

            button.dataset.label = originalText;

            button.textContent = "✓ Added";

            setTimeout(() => {
                button.textContent = originalText;
            }, 900);
        }
    });


    variantClose?.addEventListener(
        "click",
        closeVariantPicker
    );


    variantOverlay?.addEventListener("click", event => {
        if (event.target === variantOverlay) {
            closeVariantPicker();
        }
    });


    /* =====================================================
       PRODUCT GRID EVENTS
    ===================================================== */

    productGrid?.addEventListener("click", event => {

        const addButton = event.target.closest(".add-button");

        const heartButton = event.target.closest(".heart-button");


        if (addButton) {
            const card = addButton.closest(".product-card");

            const product = getProductDetails(card);

            if (!product) return;

            openVariantPicker(product, addButton);
        }


        if (heartButton) {
            const card = heartButton.closest(".product-card");

            const product = getProductDetails(card);

            if (product) {
                toggleFavourite(product);
            }
        }
    });


    /* =====================================================
       ORDER TYPE - DINE IN / CHECKOUT
    ===================================================== */

    function updateDineInButton() {
        if (!dineInButton) return;

        dineInButton.setAttribute(
            "aria-pressed",
            String(dineInMode)
        );
    }


    function setDineInMode(on) {
        dineInMode = on;

        writeStorage(DINE_IN_KEY, on);

        updateDineInButton();
    }


    function chooseOrderType(type) {
        selectedType = type;

        $$(".pay-option", payOptions || document).forEach(option => {

            const selected = option.dataset.pay === type;

            option.classList.toggle("active", selected);

            option.setAttribute(
                "aria-checked",
                String(selected)
            );
        });

        if (payError) {
            payError.hidden = true;
        }
    }


    /* =====================================================
       RESET ORDER SHEET
    ===================================================== */

    function resetSheet() {
        selectedType = null;

        if (sheetForm) {
            sheetForm.hidden = false;
        }

        if (orderSuccess) {
            orderSuccess.hidden = true;
        }

        if (payError) {
            payError.hidden = true;
        }
        if (authRequiredMessage) {
            authRequiredMessage.hidden = true;
        }


        $$(".pay-option", payOptions || document).forEach(option => {

            option.classList.remove("active");

            option.setAttribute("aria-checked", "false");
        });


        if (dineInMode) {
            chooseOrderType("Dine-in");
        }
    }


    /* =====================================================
       OPEN / CLOSE CART SHEET
    ===================================================== */

    function openSheet() {
        if (cart.size === 0) {
            showToast("Your cart is empty");

            return;
        }

        resetSheet();

        sheetOverlay?.classList.add("show");

        document.body.classList.add("sheet-open");
    }


    function closeSheet() {
        sheetOverlay?.classList.remove("show");

        document.body.classList.remove("sheet-open");

        resetSheet();
    }


    cartBar?.addEventListener("click", openSheet);


    cartBar?.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            event.stopImmediatePropagation();

            openSheet();
        }
    });


    /* TOP MY CART BUTTON */

    $$("[data-open-cart]:not(.nav-link)").forEach(button => {

        button.addEventListener("click", event => {

            event.preventDefault();
            event.stopImmediatePropagation();

            openSheet();
        });
    });


    sheetClose?.addEventListener("click", closeSheet);


    sheetOverlay?.addEventListener("click", event => {
        if (event.target === sheetOverlay) {
            closeSheet();
        }
    });


    /* =====================================================
       CART QUANTITY BUTTONS
    ===================================================== */

    cartList?.addEventListener("click", event => {

        const increase = event.target.closest("[data-inc]");

        const decrease = event.target.closest("[data-dec]");

        const remove = event.target.closest("[data-remove]");


        if (increase) {
            changeQuantity(increase.dataset.inc, 1);
        }

        if (decrease) {
            changeQuantity(decrease.dataset.dec, -1);
        }

        if (remove) {
            cart.delete(remove.dataset.remove);

            renderCart();
        }
    });


    /* =====================================================
       ORDER TYPE SELECTION
    ===================================================== */

    payOptions?.addEventListener("click", event => {

        const option = event.target.closest(".pay-option");

        if (!option) return;

        chooseOrderType(option.dataset.pay);

        setDineInMode(option.dataset.pay === "Dine-in");
    });


    /* TOP DINE-IN BUTTON */

    dineInButton?.addEventListener("click", () => {

        setDineInMode(!dineInMode);

        showToast(
            dineInMode
                ? "Dine-in selected"
                : "Dine-in turned off"
        );
    });


    /* =====================================================
       CONTINUE -> DINE IN / CHECKOUT
    ===================================================== */

placeOrderButton?.addEventListener("click", async (event) => {

    event.preventDefault();
    event.stopImmediatePropagation();

    // Guest user block
    if (window.AROMA_AUTH?.isAuthenticated !== true) {

        if (authRequiredMessage) {
            authRequiredMessage.hidden = false;
        }

        console.log("Guest user blocked from ordering");
        return;
    }

    if (cart.size === 0) {
        showToast("Your cart is empty");
        return;
    }

    if (!selectedType) {
        if (payError) payError.hidden = false;
        return;
    }

    await saveCart();

    writeStorage("orderType", selectedType);

    if (selectedType === "Dine-in") {
        const table = readStorage("tableNo", null);

        window.location.href = table
            ? PAGE_URLS.dinein + "?table=" + encodeURIComponent(table)
            : PAGE_URLS.dinein;
    } else {
        window.location.href = PAGE_URLS.checkout;
    }

});

    orderSuccessDone?.addEventListener(
        "click",
        closeSheet
    );


        /* =====================================================
       FAVOURITES
    ===================================================== */

    function updateFavouriteButtons() {

        productCards.forEach(card => {

            const product = getProductDetails(card);

            const button = $(".heart-button", card);

            if (!product || !button) return;

            const isFavourite = favourites.some(
                item => item.id === product.id
            );


            button.textContent = isFavourite ? "♥" : "♡";

            button.classList.toggle("active", isFavourite);

            button.classList.toggle("is-favourite", isFavourite);

            button.setAttribute(
                "aria-pressed",
                String(isFavourite)
            );

            button.setAttribute(
                "aria-label",
                `${isFavourite ? "Remove" : "Add"} ${
                    product.name
                } ${
                    isFavourite ? "from" : "to"
                } favourites`
            );

        });
    }


    function toggleFavourite(product) {

        const index = favourites.findIndex(
            item => item.id === product.id
        );


        if (index >= 0) {

            favourites.splice(index, 1);

            showToast("Removed from favourites");

        } else {

            favourites.push(product);

            showToast("Added to favourites");
        }


        writeStorage(FAVOURITES_KEY, favourites);

        updateFavouriteButtons();
    }


    /* =====================================================
       FAVOURITES WINDOW
    ===================================================== */

    function getSavedModal() {

        let modal = $("#aromaSavedView");

        if (modal) return modal;


        modal = document.createElement("div");

        modal.id = "aromaSavedView";

        modal.className = "aroma-saved-view";

        modal.hidden = true;


        modal.innerHTML = `
            <section
                class="aroma-saved-box"
                role="dialog"
                aria-modal="true"
                aria-labelledby="aromaSavedTitle"
            >

                <button
                    type="button"
                    class="aroma-saved-close"
                    aria-label="Close"
                >×</button>

                <h2 id="aromaSavedTitle"></h2>

                <div class="aroma-saved-content"></div>

            </section>
        `;


        document.body.appendChild(modal);


        $(".aroma-saved-close", modal).addEventListener(
            "click",
            () => {
                modal.hidden = true;
            }
        );


        modal.addEventListener("click", event => {

            if (event.target === modal) {
                modal.hidden = true;
            }

        });


        return modal;
    }


    function showSavedView(viewName) {

        const modal = getSavedModal();

        const title = $("#aromaSavedTitle", modal);

        const content = $(".aroma-saved-content", modal);


        content.replaceChildren();


        function showMessage(message) {

            const paragraph = document.createElement("p");

            paragraph.textContent = message;

            content.appendChild(paragraph);
        }


        if (viewName === "favourites") {

            title.textContent = "Your Favourites";


            if (favourites.length === 0) {

                showMessage(
                    "No favourites yet. Tap a heart on any menu item to save it."
                );
            }


            favourites.forEach(item => {

                const row = document.createElement("div");

                row.className = "saved-product";


                /* PRODUCT IMAGE */

                if (item.image) {

                    const image = document.createElement("img");

                    image.src = item.image;

                    image.alt = item.name;

                    row.appendChild(image);
                }


                /* PRODUCT DETAILS */

                const info = document.createElement("div");

                info.className = "saved-product-info";


                const name = document.createElement("h3");

                name.textContent = item.name;


                const price = document.createElement("p");

                price.textContent = formatPrice(item.price);


                info.append(name, price);


                /* ACTION BUTTONS */

                const actions = document.createElement("div");

                actions.className = "saved-actions";


                const addButton = document.createElement("button");

                addButton.type = "button";

                addButton.textContent = "Add to Cart";


                addButton.addEventListener("click", () => {

                    modal.hidden = true;

                    openVariantPicker(item);
                });


                const removeButton = document.createElement("button");

                removeButton.type = "button";

                removeButton.className = "light";

                removeButton.textContent = "Remove";


                removeButton.addEventListener("click", () => {

                    toggleFavourite(item);

                    showSavedView("favourites");
                });


                actions.append(addButton, removeButton);

                row.append(info, actions);

                content.appendChild(row);

            });

        }


        modal.hidden = false;
    }


    /* =====================================================
       SIDEBAR FAVOURITES LINK
    ===================================================== */

    $$(".nav-links .nav-link").forEach(link => {

        const label = link.textContent.trim().toLowerCase();

        if (label.includes("favourites")) {

            link.addEventListener("click", event => {

                event.preventDefault();

                showSavedView("favourites");
            });
        }
    });


    /* =====================================================
       FOOD PHOTOS
       PHOTO TILE BACKGROUND
    ===================================================== */

    const BOX_WIDTH = 800;

    const BOX_HEIGHT = 600;


    function paintPhotoTile(image) {

        const box = image.parentElement;

        if (!box || !image.naturalWidth) return;


        const photoRatio =
            image.naturalWidth / image.naturalHeight;

        const boxRatio =
            BOX_WIDTH / BOX_HEIGHT;


        if (
            Math.abs(photoRatio - boxRatio) / boxRatio < 0.03
        ) {
            return;
        }


        const probe = new Image();

        probe.crossOrigin = "anonymous";


        probe.onload = () => {

            try {

                const canvas = document.createElement("canvas");

                canvas.width = BOX_WIDTH;

                canvas.height = BOX_HEIGHT;


                const ctx = canvas.getContext("2d");

                if (!ctx) return;


                const w = probe.naturalWidth;

                const h = probe.naturalHeight;


                const scale = Math.min(
                    BOX_WIDTH / w,
                    BOX_HEIGHT / h
                );


                const drawW = w * scale;

                const drawH = h * scale;


                const x = (BOX_WIDTH - drawW) / 2;

                const y = (BOX_HEIGHT - drawH) / 2;


                ctx.drawImage(
                    probe,
                    x,
                    y,
                    drawW,
                    drawH
                );


                if (photoRatio < boxRatio) {

                    /* LEFT AND RIGHT */

                    ctx.drawImage(
                        probe,
                        0,
                        0,
                        2,
                        h,
                        0,
                        0,
                        x + 1,
                        BOX_HEIGHT
                    );


                    ctx.drawImage(
                        probe,
                        w - 2,
                        0,
                        2,
                        h,
                        x + drawW - 1,
                        0,
                        BOX_WIDTH - x - drawW + 1,
                        BOX_HEIGHT
                    );

                } else {

                    /* TOP AND BOTTOM */

                    ctx.drawImage(
                        probe,
                        0,
                        0,
                        w,
                        2,
                        0,
                        0,
                        BOX_WIDTH,
                        y + 1
                    );


                    ctx.drawImage(
                        probe,
                        0,
                        h - 2,
                        w,
                        2,
                        0,
                        y + drawH - 1,
                        BOX_WIDTH,
                        BOX_HEIGHT - y - drawH + 1
                    );
                }


                box.style.backgroundImage =
                    `url(${canvas.toDataURL("image/jpeg", 0.8)})`;

                box.style.backgroundSize = "100% 100%";

            } catch (error) {

                /* Original photo remains visible */

            }
        };


        probe.src = image.currentSrc || image.src;
    }


    function showPhotoMissing(image) {

        const box = image.parentElement;

        const card = image.closest(".product-card");

        if (!box) return;


        box.classList.add("img-missing");

        box.dataset.name =
            $("h3", card)?.textContent.trim() || "";
    }


    /* INITIALIZE PRODUCT IMAGES */

    $$(".product-image img").forEach(image => {

        image.addEventListener("error", () => {
            showPhotoMissing(image);
        });


        if (image.complete && image.naturalWidth === 0) {

            showPhotoMissing(image);

        } else if (image.complete) {

            paintPhotoTile(image);

        } else {

            image.addEventListener("load", () => {
                paintPhotoTile(image);
            });
        }

    });


    /* =====================================================
       KEYBOARD CONTROLS
       ESC = CLOSE ALL WINDOWS
    ===================================================== */

    document.addEventListener("keydown", event => {

        if (event.key !== "Escape") return;


        setFilterPanel(false);

        closeSheet();

        closeVariantPicker();


        const modal = $("#aromaSavedView");

        if (modal) {
            modal.hidden = true;
        }
    });


    /* =====================================================
       FOOTER YEAR
    ===================================================== */

    const footerText = $(".main-footer > span");

    if (footerText) {

        footerText.textContent =
            `© ${new Date().getFullYear()} Aroma House · Crafted with care`;
    }


    /* =====================================================
       START MENU PAGE
    ===================================================== */

    restoreCart();

    updateDineInButton();

    setupFilterCategories();

    updateFavouriteButtons();

    renderCart();

    setCategory("all");


    console.log("Aroma House menu initialized successfully");

}


/* =====================================================
   DOM READY
===================================================== */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initMenuPage
    );

} else {

    initMenuPage();

}