
/* =========================================
   AROMA HOUSE — CHATBOT (self-contained)
   Add before </body>:  <script src="chatbot.js"></script>
========================================= */
(function () {
    "use strict";

    /* ---------- MENU DATA ---------- */
    // [name, category, price, rating, description]
    const MENU = [
        ["Cappuccino", "coffee", 159, 4.9, "Rich espresso, steamed milk and silky foam."],
        ["Cold Coffee", "coffee", 179, 4.8, "Creamy, chilled coffee with a smooth finish."],
        ["Americano", "coffee", 159, 4.7, "Bold espresso with a clean, rich taste."],
        ["Masala Chai", "coffee", 79, 4.9, "Comforting Indian tea with aromatic spices."],
        ["Espresso", "coffee", 149, 4.7, "A short, intense shot of freshly ground coffee."],
        ["Cafe Latte", "coffee", 169, 4.8, "Velvety steamed milk poured over fresh espresso."],
        ["Flat White", "coffee", 179, 4.8, "Silky microfoam over a double shot of espresso."],
        ["Cafe Mocha", "coffee", 189, 4.9, "Espresso, steamed milk and rich chocolate in one cup."],

        ["Vanilla Dream", "icecream", 99, 4.8, "Classic creamy vanilla with colourful sprinkles."],
        ["Chocolate Bliss", "icecream", 119, 4.9, "Deep chocolate flavour in a rich, creamy scoop."],
        ["Berry Swirl", "icecream", 129, 4.7, "Sweet strawberry swirled into creamy ice cream."],
        ["Caramel Crunch", "icecream", 139, 4.8, "Smooth caramel ice cream with crunchy bits."],
        ["Pistachio Dream", "icecream", 149, 4.8, "Two scoops of pistachio ice cream in a crisp waffle cone."],
        ["Sprinkle Delight", "icecream", 109, 4.6, "A sweet cone topped with rainbow sprinkles."],
        ["Strawberry Trio", "icecream", 169, 4.7, "Three cones of strawberry ice cream with fresh berries."],
        ["Mango Soft Serve", "icecream", 119, 4.8, "Smooth, golden mango soft serve in a waffle cone."],

        ["Grilled Sandwich", "snacks", 159, 4.8, "Golden toasted bread with veggies and cheese."],
        ["French Fries", "snacks", 149, 4.6, "Crispy golden fries with a pinch of peri-peri."],
        ["Veg Burger", "snacks", 179, 4.7, "Juicy burger with fresh lettuce and creamy sauce."],
        ["Cheese Garlic Bread", "snacks", 149, 4.8, "Toasted bread loaded with garlic butter and melted cheese."],
        ["Veg Pizza", "snacks", 249, 4.7, "Cheesy pizza slices with fresh veggies and herbs."],
        ["Creamy Pasta", "snacks", 219, 4.6, "Pasta tossed in a rich, creamy white sauce."],
        ["Cheese Nachos", "snacks", 179, 4.5, "Crunchy nachos with melted cheese and salsa."],
        ["Paneer Wrap", "snacks", 169, 4.6, "Soft wrap filled with spiced paneer and crunchy veggies."],

        ["Chocolate Brownie", "desserts", 129, 4.9, "A rich, fudgy brownie for your sweet cravings."],
        ["Blueberry Cheesecake", "desserts", 199, 4.8, "Velvety cheesecake topped with fresh blueberry sauce."],
        ["Choco Lava Cake", "desserts", 149, 4.9, "Warm chocolate cake with a molten, gooey centre."],
        ["Belgian Waffle", "desserts", 189, 4.7, "Crisp golden waffle served with syrup and fruit."],
        ["Glazed Donuts", "desserts", 99, 4.6, "Soft, fluffy donuts with a sweet glaze."],
        ["Tiramisu", "desserts", 229, 4.8, "Coffee-soaked layers with creamy mascarpone and cocoa."],
        ["Choco Chip Cookies", "desserts", 89, 4.7, "Warm, chewy cookies loaded with chocolate chips."],
        ["Fluffy Pancakes", "desserts", 179, 4.7, "Stack of fluffy pancakes with honey and berries."]
    ].map(function (m) {
        return { name: m[0], cat: m[1], price: m[2], rating: m[3], desc: m[4], special: false };
    });

    // Home page specials (prices as shown on the home page)
    const SPECIALS = [
        ["Iced Layered Coffee Beverage", "coffee", 1060, "Chilled, creamy iced coffee with fresh milk."],
        ["Creamy Caramel Coffee", "coffee", 1500, "Smooth espresso, velvety milk and sweet buttery caramel."],
        ["Matcha Harmony", "coffee", 1000, "Smooth, earthy matcha blended with creamy milk."],
        ["Normal Coffee", "coffee", 500, "Freshly brewed coffee with a rich aroma."],
        ["Alfredo Pasta", "snacks", 500, "Creamy Alfredo pasta with herbs and cheese."],
        ["Spicy Peri Peri Chicken Loaded Fries", "snacks", 300, "Crispy fries with peri-peri chicken and cheese sauce."],
        ["Cheese Sandwich", "snacks", 250, "Toasted snack filled with creamy cheese."],
        ["Dhahi Puri", "snacks", 300, "Crispy puris with yogurt and tangy chutneys."],
        ["Fudgy Chocolate Brownie with Vanilla Ice Cream", "desserts", 500, "Warm brownie with vanilla ice cream."],
        ["Creamy Strawberry Ice-cream with Fresh Chunks", "icecream", 1500, "Deep strawberry flavour with fresh chunks."],
        ["Oreo Ice Cream", "icecream", 1000, "Creamy ice cream with Oreo crunch."],
        ["American Nuts", "icecream", 1200, "Silky caramel ice cream with a crunchy finish."]
    ].map(function (m) {
        return { name: m[0], cat: m[1], price: m[2], rating: null, desc: m[3], special: true };
    });

    const ALL = MENU.concat(SPECIALS);

    const CAT_LABEL = {
        coffee: "Coffee & Tea",
        icecream: "Ice Cream",
        snacks: "Snacks",
        desserts: "Desserts"
    };

    const INFO = {
        phone: "9978679489",
        email: "hello@aromahouse.com",
        insta: "https://www.instagram.com/aroma_cafe_09?mdxt=MTc1cnZjY2lnZnM0Mg=="
    };

    /* ---------- HELPERS ---------- */
    const rupee = function (n) { return "₹" + n.toLocaleString("en-IN"); };
    const esc = function (s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    };
    const has = function (q, re) { return re.test(q); };

    function itemRow(i) {
        const r = i.rating ? ' <small>★ ' + i.rating + '</small>' : '';
        return '<div class="ahc-item"><span>' + esc(i.name) + r + '</span><b>' + rupee(i.price) + '</b></div>';
    }

    function itemList(list) {
        return list.map(itemRow).join("");
    }

    /* ---------- STYLES ---------- */
    const css = `
    .ahc-launcher,.ahc-window,.ahc-window *{box-sizing:border-box;font-family:'Montserrat',Arial,sans-serif}
    .ahc-launcher{position:fixed;right:22px;bottom:22px;z-index:9000;width:58px;height:58px;border-radius:50%;
        border:none;background:#5f8a4b;color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;
        box-shadow:0 8px 24px rgba(36,62,34,.35);transition:transform .25s,background .25s}
    .ahc-launcher:hover{transform:scale(1.07);background:#3f5f32}
    .ahc-launcher svg{width:26px;height:26px;fill:#fff}
    .ahc-window{position:fixed;right:22px;bottom:92px;z-index:9000;width:370px;max-width:calc(100vw - 24px);
        height:540px;max-height:calc(100vh - 120px);display:flex;flex-direction:column;background:#fff;
        border:1px solid #e5e7e4;border-radius:18px;box-shadow:0 20px 50px rgba(0,0,0,.18);overflow:hidden;
        opacity:0;visibility:hidden;transform:translateY(16px) scale(.98);transition:.28s}
    .ahc-window.open{opacity:1;visibility:visible;transform:none}
    .ahc-head{display:flex;align-items:center;gap:12px;padding:15px 16px;background:#fff;border-bottom:1px solid #eef0ec}
    .ahc-avatar{width:40px;height:40px;border-radius:50%;background:#eef3e1;color:#3f5f32;display:flex;
        align-items:center;justify-content:center;font-weight:700;font-size:15px;flex-shrink:0}
    .ahc-title{flex:1;min-width:0}
    .ahc-title strong{display:block;font-size:14px;color:#1f2a1d}
    .ahc-title span{display:flex;align-items:center;gap:6px;font-size:11px;color:#7a857400;color:#6b7766}
    .ahc-title span::before{content:'';width:7px;height:7px;border-radius:50%;background:#5f8a4b}
    .ahc-close{width:32px;height:32px;border:none;border-radius:50%;background:#f3f4f2;color:#444;font-size:20px;
        cursor:pointer;line-height:1}
    .ahc-close:hover{background:#e7e9e5}
    .ahc-body{flex:1;overflow-y:auto;padding:16px;background:#fff;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}
    .ahc-msg{max-width:86%;padding:10px 13px;border-radius:14px;font-size:12.5px;line-height:1.65;word-wrap:break-word;
        animation:ahcIn .25s ease}
    .ahc-msg.bot{align-self:flex-start;background:#f4f5f3;color:#26301f;border-bottom-left-radius:4px}
    .ahc-msg.user{align-self:flex-end;background:#e9f1e0;color:#1f2a1d;border-bottom-right-radius:4px}
    .ahc-msg a{color:#3f5f32;font-weight:600}
    .ahc-msg b{font-weight:600}
    .ahc-item{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-top:1px solid #e4e7e1}
    .ahc-item:first-of-type{border-top:none;margin-top:6px}
    .ahc-item small{color:#6b7766;margin-left:4px}
    .ahc-item b{color:#3f5f32;white-space:nowrap}
    .ahc-note{display:block;margin-top:6px;font-size:11px;color:#6b7766}
    .ahc-chips{display:flex;flex-wrap:wrap;gap:7px;margin-top:2px}
    .ahc-chip{padding:7px 12px;border:1px solid #d9ded4;border-radius:20px;background:#fff;color:#33402d;
        font-size:11px;cursor:pointer;transition:.2s}
    .ahc-chip:hover{border-color:#5f8a4b;color:#3f5f32;background:#f6faf1}
    .ahc-typing{align-self:flex-start;display:flex;gap:4px;padding:12px 14px;background:#f4f5f3;border-radius:14px;border-bottom-left-radius:4px}
    .ahc-typing i{width:6px;height:6px;border-radius:50%;background:#9aa595;animation:ahcDot 1s infinite}
    .ahc-typing i:nth-child(2){animation-delay:.15s}.ahc-typing i:nth-child(3){animation-delay:.3s}
    .ahc-form{display:flex;align-items:center;gap:10px;padding:12px 14px;border-top:1px solid #eef0ec;background:#fff}
    .ahc-input{flex:1;min-width:0;height:42px;padding:0 15px;border:1px solid #dfe3da;border-radius:24px;outline:none;
        font-size:12.5px;color:#1f2a1d;background:#fff;transition:border .2s}
    .ahc-input:focus{border-color:#5f8a4b}
    .ahc-send{width:42px;height:42px;border:none;border-radius:50%;background:#5f8a4b;color:#fff;cursor:pointer;
        display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:background .2s,transform .2s}
    .ahc-send:hover{background:#3f5f32;transform:scale(1.05)}
    .ahc-send svg{width:18px;height:18px;fill:#fff;margin-left:2px}
    .ahc-foot{text-align:center;font-size:10px;color:#9aa295;padding:0 0 9px;background:#fff}
    @keyframes ahcIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
    @keyframes ahcDot{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-4px);opacity:1}}
    @media(max-width:480px){
        .ahc-launcher{right:14px;bottom:14px}
        .ahc-window{right:0;bottom:0;width:100vw;max-width:100vw;height:100vh;max-height:100vh;border-radius:0}
    }`;

    const styleEl = document.createElement("style");
    styleEl.textContent = css;
    document.head.appendChild(styleEl);

    /* ---------- HTML ---------- */
    const root = document.createElement("div");
    root.innerHTML = `
    <button class="ahc-launcher" type="button" aria-label="Open chat">
        <svg viewBox="0 0 24 24"><path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2z"/></svg>
    </button>
    <section class="ahc-window" role="dialog" aria-label="Aroma House assistant">
        <div class="ahc-head">
            <div class="ahc-avatar">A</div>
            <div class="ahc-title"><strong>Aroma House Assistant</strong><span>Online</span></div>
            <button class="ahc-close" type="button" aria-label="Close chat">×</button>
        </div>
        <div class="ahc-body" id="ahcBody" aria-live="polite"></div>
        <form class="ahc-form" id="ahcForm" autocomplete="off">
            <input class="ahc-input" id="ahcInput" type="text" placeholder="Type your question..." maxlength="200">
            <button class="ahc-send" type="submit" aria-label="Send">
                <svg viewBox="0 0 24 24"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg>
            </button>
        </form>
        <div class="ahc-foot">Aroma House · Fresh coffee. Beautiful moments.</div>
    </section>`;
    document.body.appendChild(root);

    const launcher = root.querySelector(".ahc-launcher");
    const win = root.querySelector(".ahc-window");
    const closeBtn = root.querySelector(".ahc-close");
    const body = root.querySelector("#ahcBody");
    const form = root.querySelector("#ahcForm");
    const input = root.querySelector("#ahcInput");

    /* ---------- UI FUNCTIONS ---------- */
    function scrollDown() { body.scrollTop = body.scrollHeight; }

    function addUser(text) {
        const d = document.createElement("div");
        d.className = "ahc-msg user";
        d.textContent = text;
        body.appendChild(d);
        scrollDown();
    }

    function addBot(html, chips) {
        const d = document.createElement("div");
        d.className = "ahc-msg bot";
        d.innerHTML = html;
        body.appendChild(d);
        if (chips && chips.length) {
            const wrap = document.createElement("div");
            wrap.className = "ahc-chips";
            chips.forEach(function (c) {
                const b = document.createElement("button");
                b.type = "button";
                b.className = "ahc-chip";
                b.textContent = c;
                b.addEventListener("click", function () { send(c); });
                wrap.appendChild(b);
            });
            body.appendChild(wrap);
        }
        scrollDown();
    }

    function showTyping() {
        const t = document.createElement("div");
        t.className = "ahc-typing";
        t.innerHTML = "<i></i><i></i><i></i>";
        body.appendChild(t);
        scrollDown();
        return t;
    }

    function send(text) {
        text = (text || "").trim();
        if (!text) return;
        addUser(text);
        input.value = "";
        const t = showTyping();
        setTimeout(function () {
            t.remove();
            const r = reply(text);
            addBot(r.html, r.chips);
        }, 450 + Math.random() * 350);
    }

    function toggle(open) {
        const show = typeof open === "boolean" ? open : !win.classList.contains("open");
        win.classList.toggle("open", show);
        if (show) {
            if (!body.children.length) welcome();
            setTimeout(function () { input.focus(); }, 300);
        }
    }

    launcher.addEventListener("click", function () { toggle(); });
    closeBtn.addEventListener("click", function () { toggle(false); });
    form.addEventListener("submit", function (e) { e.preventDefault(); send(input.value); });
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && win.classList.contains("open")) toggle(false);
    });

    /* ---------- BOT BRAIN ---------- */
    const DEFAULT_CHIPS = ["Show menu", "Cheapest items", "Top rated", "How to order?", "Contact"];

    function welcome() {
        addBot("Hello! Welcome to <b>Aroma House</b> ☕<br>How can I help you today? You can ask me about our menu, prices, ordering or anything about our cafe.", DEFAULT_CHIPS);
    }

    const STOP = ["what", "which", "with", "have", "show", "tell", "about", "price", "cost", "much", "kitna", "kitne",
        "kya", "hai", "hain", "batao", "bataiye", "dikhao", "mujhe", "chahiye", "item", "items", "menu", "your", "available",
        "please", "want", "like", "give", "list", "here", "there", "that", "this", "best", "good", "cream", "ice", "coffee",
        "cheese", "chocolate", "under", "above", "below", "over", "less", "more", "than", "rupees", "rupee"];

    function detectCategory(q) {
        if (has(q, /ice\s*-?cream|icecream|kulfi|scoop|cone|gelato/)) return "icecream";
        if (has(q, /dessert|sweet|cake|brownie|cookie|waffle|pancake|donut|mithai/)) return "desserts";
        if (has(q, /snack|burger|pizza|pasta|fries|sandwich|nachos|wrap|bread|khana|food|bite/)) return "snacks";
        if (has(q, /coffee|tea\b|chai|latte|espresso|drink|beverage|matcha|mocha|cappuccino|peene|pina/)) return "coffee";
        return null;
    }

    function categoryAnswer(cat) {
        const list = MENU.filter(function (m) { return m.cat === cat; });
        return {
            html: "<b>" + CAT_LABEL[cat] + "</b> (" + list.length + " items)" + itemList(list) +
                '<span class="ahc-note">Full menu: <a href="/menu/">Our Menu</a></span>',
            chips: ["Cheapest " + CAT_LABEL[cat].split(" ")[0], "Top rated", "How to order?"]
        };
    }

    function findItems(q) {
        // 1) full item name inside the query
        const exact = ALL.filter(function (i) { return q.indexOf(i.name.toLowerCase()) !== -1; });
        if (exact.length) return exact.slice(0, 4);

        // 2) distinctive word match
        const tokens = q.split(/[^a-z]+/).filter(function (w) { return w.length >= 4 && STOP.indexOf(w) === -1; });
        if (!tokens.length) return [];

        const scored = ALL.map(function (i) {
            const n = i.name.toLowerCase();
            let s = 0;
            tokens.forEach(function (t) {
                if (n.indexOf(t) !== -1) s += 2;
                else if (i.desc.toLowerCase().indexOf(t) !== -1) s += 1;
            });
            return { i: i, s: s };
        }).filter(function (x) { return x.s > 0; });

        scored.sort(function (a, b) { return b.s - a.s; });
        return scored.slice(0, 4).map(function (x) { return x.i; });
    }

    function itemAnswer(list) {
        if (list.length === 1) {
            const i = list[0];
            const rating = i.rating ? "<br>Rating: ★ " + i.rating : "";
            return {
                html: "<b>" + esc(i.name) + "</b> — " + rupee(i.price) + "<br>" + esc(i.desc) + rating +
                    "<br><span class='ahc-note'>Category: " + CAT_LABEL[i.cat] + "</span>",
                chips: ["Show menu", "How to order?"]
            };
        }

        return {
            html: "Here are the items I found:" + itemList(list) + '<span class="ahc-note">Visit our menu page to place your order.</span>',
            chips: ["Show menu", "How to order?"]
        };
    }

    function reply(raw) {
        const q = raw.toLowerCase().trim();

        // Greetings / small talk
        if (has(q, /^(hi+|hello+|hey+|hola|namaste|namaskar|good\s*(morning|afternoon|evening))\b/))
            return { html: "Hello! 😊 Welcome to Aroma House. How can I help you today?", chips: DEFAULT_CHIPS };

        if (has(q, /thank|thanks|shukriya|dhanyavaad|dhanyawad/))
            return { html: "You're very welcome! If you have any other questions, feel free to ask. ☕", chips: ["Show menu", "Contact"] };

        if (has(q, /\b(bye|goodbye|see you|alvida)\b/))
            return { html: "Thank you for visiting Aroma House! We hope to see you again soon. ☕" };

        if (has(q, /who are you|your name|kaun ho|tum kaun|aap kaun/))
            return { html: "I am the <b>Aroma House Assistant</b>. I can help you with our menu, prices, ordering and cafe information.", chips: DEFAULT_CHIPS };

        // Contact
        if (has(q, /contact|phone|number|call|mobile|email|mail|instagram|insta|social|sampark/))
            return {
                html: "<b>Contact Aroma House</b><br>📞 " + INFO.phone + '<br>✉️ <a href="mailto:' + INFO.email + '">' + INFO.email +
                    '</a><br>📷 <a href="' + INFO.insta + '" target="_blank" rel="noopener">Instagram</a>',
                chips: ["Book a table", "Show menu"]
            };

        // Reservation
        if (has(q, /reserv|book|table|booking/))
            return {
                html: 'To book a table, please visit our <a href="/reservation/" target="_blank" rel="noopener">Book a Table</a> page, or call us at ' + INFO.phone + ".",
                chips: ["Contact", "Show menu"]
            };

        // About
        if (has(q, /about|story|established|since|opened|kab|history|aroma house kya|owner/))
            return {
                html: "<b>Aroma House</b> was established in 2024 — a place where you can enjoy great coffee, delicious food and a warm atmosphere. Coffee is our specialty, and our cozy ambience makes us special.",
                chips: ["Show menu", "Top rated"]
            };

        // Ordering / delivery / dine-in / tax / payment
        if (has(q, /how.*order|order kaise|place.*order|ordering|order|dine|delivery|deliver|checkout|home|takeaway|take away/) &&
            !has(q, /order history/))
            return {
                html: "<b>Ordering is easy:</b><br>1. Visit the menu or home page and click <b>Order Now / Add</b>.<br>2. Check the quantity of your items in the order summary.<br>3. Choose <b>Dine-in</b> (enjoy your food at the cafe) or <b>Checkout</b> (home delivery).<br>4. Click <b>Continue</b> to proceed.<br><span class='ahc-note'>A 5% tax is added to your bill.</span>",
                chips: ["Show menu", "How much is the tax?"]
            };

        if (has(q, /tax|gst|bill|invoice|payment|pay\b/))
            return { html: "A <b>5% tax</b> is added to your bill. Your order summary clearly displays the Subtotal, Tax and Total Payment.", chips: ["How to order?"] };

        // Hours / location (not on site)
        if (has(q, /time|timing|hours|open|close|khula|band|kab tak/))
            return { html: "Our opening hours are not currently listed on the website. Please call us at <b>" + INFO.phone + "</b> for accurate information.", chips: ["Contact"] };

        if (has(q, /where|location|address|kaha|kahan|direction|map|near/))
            return { html: "Our address is not currently listed on the website. Please call us at <b>" + INFO.phone + '</b> or visit our <a href="' + INFO.insta + '" target="_blank" rel="noopener">Instagram page</a> for location details.', chips: ["Contact"] };

        // Veg / diet
        if (has(q, /\bveg\b|vegetarian|non[\s-]?veg|egg|jain|chicken|vegan/))
            return {
                html: "All items in our regular menu are <b>vegetarian</b>. We also have a special <b>Spicy Peri Peri Chicken Loaded Fries</b> on our home page (" + rupee(300) + "). For egg-free or vegan options, please call us to confirm: " + INFO.phone + ".",
                chips: ["Show menu"]
            };

        // Price filter: under / above N
        const num = q.match(/(\d{2,4})/);

        if (num && has(q, /under|below|less|within|upto|up to|tak|se kam|budget|kam/)) {
            const cat = detectCategory(q);
            const n = Number(num[1]);
            let list = MENU.filter(function (m) { return m.price <= n && (!cat || m.cat === cat); });
            list.sort(function (a, b) { return a.price - b.price; });

            if (!list.length) return { html: "Sorry, no items were found within this budget. Our cheapest item starts at " + rupee(Math.min.apply(null, MENU.map(function (m) { return m.price; }))) + ".", chips: ["Cheapest items"] };

            return { html: "<b>Items up to " + rupee(n) + "</b> (" + list.length + ")" + itemList(list.slice(0, 10)) + (list.length > 10 ? '<span class="ahc-note">' + (list.length - 10) + ' more items are available on the menu page.</span>' : ""), chips: ["Top rated", "How to order?"] };
        }

        if (num && has(q, /above|over|more than|se zyada|se jyada|zyada|jyada|expensive above/)) {
            const cat2 = detectCategory(q);
            const n2 = Number(num[1]);
            const list2 = MENU.filter(function (m) { return m.price >= n2 && (!cat2 || m.cat === cat2); }).sort(function (a, b) { return b.price - a.price; });

            if (list2.length) return { html: "<b>Items above " + rupee(n2) + "</b>" + itemList(list2.slice(0, 10)), chips: ["Cheapest items", "Show menu"] };
        }

        // Cheapest / most expensive / top rated
        if (has(q, /cheap|sasta|sasti|lowest|low price|affordable|kam price/)) {
            const cat3 = detectCategory(q);
            const list3 = MENU.filter(function (m) { return !cat3 || m.cat === cat3; }).sort(function (a, b) { return a.price - b.price; }).slice(0, 5);
            return { html: "<b>Our most affordable items" + (cat3 ? " (" + CAT_LABEL[cat3] + ")" : "") + "</b>" + itemList(list3), chips: ["Top rated", "Show menu"] };
        }

        if (has(q, /expensive|mehnga|mehenga|costly|premium|highest price/)) {
            const cat4 = detectCategory(q);
            const list4 = MENU.filter(function (m) { return !cat4 || m.cat === cat4; }).sort(function (a, b) { return b.price - a.price; }).slice(0, 5);
            return { html: "<b>Our premium items" + (cat4 ? " (" + CAT_LABEL[cat4] + ")" : "") + "</b>" + itemList(list4), chips: ["Cheapest items", "Top rated"] };
        }

        if (has(q, /top rated|best|popular|favourite|favorite|bestseller|recommend|suggest|special|famous|try|rating/)) {
            const cat5 = detectCategory(q);
            const list5 = MENU.filter(function (m) { return !cat5 || m.cat === cat5; }).sort(function (a, b) { return b.rating - a.rating || a.price - b.price; }).slice(0, 5);
            return { html: "<b>Customer favourites ⭐" + (cat5 ? " (" + CAT_LABEL[cat5] + ")" : "") + "</b>" + itemList(list5), chips: ["Cheapest items", "How to order?"] };
        }

        // Home page specials
        if (has(q, /home page|homepage|special items|signature|collection/))
            return { html: "<b>Home page specials</b>" + itemList(SPECIALS) + '<span class="ahc-note">Click Order Now to explore our collection.</span>', chips: ["Show menu"] };

        // Specific item
        const found = findItems(q);
        if (found.length && !has(q, /^(show\s*)?menu$|all items|sab/)) return itemAnswer(found);

        // Category
        const cat = detectCategory(q);
        if (cat) return categoryAnswer(cat);

        // Full menu
        if (has(q, /menu|all items|everything|sab kuch|saare|sab items|what do you (have|serve)|kya milta/))
            return {
                html: "Our menu has <b>" + MENU.length + " items</b>:<br>☕ Coffee & Tea — 8<br>🍨 Ice Cream — 8<br>🥪 Snacks — 8<br>🍰 Desserts — 8<br>Which category would you like to explore?",
                chips: ["Coffee", "Ice Cream", "Snacks", "Desserts"]
            };

        // Fallback
        return {
            html: "Sorry, I could not understand your question. 🙏<br>You can ask me about our menu, prices, ordering, table reservations or contact details. You can also call us at: <b>" + INFO.phone + "</b>.",
            chips: DEFAULT_CHIPS
        };
    }
})();
