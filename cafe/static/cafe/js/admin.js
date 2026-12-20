
document.addEventListener("DOMContentLoaded", function () {

    // =====================================
    // AROMA HOUSE ADMIN PANEL
    // =====================================

    const $ = (id) => document.getElementById(id);

    // =====================================
    // SIDEBAR NAVIGATION
    // =====================================

    const navLinks = document.querySelectorAll(".sidebar nav a");

    const sections = [...navLinks]
        .map(link => $(link.getAttribute("href").replace("#", "")))
        .filter(Boolean);

    navLinks.forEach(link => {
        link.addEventListener("click", function () {
            navLinks.forEach(item => item.classList.remove("active"));
            this.classList.add("active");
        });
    });

    function updateActiveMenu() {
        let current = sections[0];

        sections.forEach(section => {
            if (section.getBoundingClientRect().top <= 120) {
                current = section;
            }
        });

        if (!current) return;

        navLinks.forEach(link => {
            link.classList.toggle(
                "active",
                link.getAttribute("href") === "#" + current.id
            );
        });
    }

    window.addEventListener("scroll", updateActiveMenu);


    // =====================================
    // CHART DATA
    // =====================================

    let D = {};

    try {
        const dataElement = $("chart-data");

        if (dataElement) {
            D = JSON.parse(dataElement.textContent) || {};
        }
    } catch (error) {
        console.error("Chart data error:", error);
    }

    const labelsAll = D.labels || [];
    const revenueAll = D.revenue || [];
    const ordersAll = D.orders || [];
    const reservationsAll = D.reservations || [];

    let range = 7;

    const GREENS = [
        "#2f4630",
        "#5f8f4b",
        "#9bbf85",
        "#c7d5bb",
        "#e3ebd3"
    ];

    const STATUS_COLORS = {
        pending: "#d9a35b",
        cancelled: "#c97b6b"
    };


    // =====================================
    // HELPERS
    // =====================================

    const sum = arr =>
        arr.reduce((total, value) => total + (Number(value) || 0), 0);

    const fmt = value =>
        Number(value || 0).toLocaleString("en-IN", {
            maximumFractionDigits: 0
        });

    const currency = value => "₹" + fmt(value);

    function last(arr) {
        return arr.slice(-range);
    }

    function niceMax(value) {
        if (value <= 0) return 1;

        const power = Math.pow(10, Math.floor(Math.log10(value)));
        const number = value / power;

        const nice =
            number <= 1 ? 1 :
            number <= 2 ? 2 :
            number <= 5 ? 5 : 10;

        return nice * power;
    }


    // =====================================
    // TOOLTIP
    // =====================================

    const tip = $("chartTip");

    function showTip(event, text) {
        if (!tip) return;

        tip.textContent = text;
        tip.style.left = event.clientX + 12 + "px";
        tip.style.top = event.clientY + 12 + "px";
        tip.classList.add("show");
    }

    function hideTip() {
        if (tip) tip.classList.remove("show");
    }

    function bindTips(element) {
        if (!element) return;

        element.querySelectorAll("[data-tip]").forEach(node => {

            node.addEventListener("mousemove", event => {
                showTip(event, node.dataset.tip);
            });

            node.addEventListener("mouseleave", hideTip);

        });
    }


    // =====================================
    // EMPTY CHART
    // =====================================

    function empty(element, message = "No data yet") {
        if (!element) return;

        element.innerHTML =
            `<div class="chart-empty">${message}</div>`;
    }


    // =====================================
    // LINE CHART - REVENUE
    // =====================================

    function lineChart(element, labels, values) {

        if (!element) return;

        if (!values.length || values.every(value => !value)) {
            return empty(element);
        }

        const W = 640;
        const H = 260;

        const p = {
            l: 60,
            r: 16,
            t: 16,
            b: 32
        };

        const max = niceMax(Math.max(...values));

        const innerW = W - p.l - p.r;
        const innerH = H - p.t - p.b;

        const x = index =>
            p.l + (
                values.length === 1
                    ? innerW / 2
                    : index * innerW / (values.length - 1)
            );

        const y = value =>
            p.t + innerH * (1 - value / max);

        let svg = `
            <svg viewBox="0 0 ${W} ${H}">
                <defs>
                    <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#5f8f4b" stop-opacity="0.35"/>
                        <stop offset="100%" stop-color="#5f8f4b" stop-opacity="0"/>
                    </linearGradient>
                </defs>
        `;

        for (let g = 0; g <= 4; g++) {

            const value = max * g / 4;
            const yy = y(value);

            svg += `
                <line class="grid-line"
                    x1="${p.l}" x2="${W - p.r}"
                    y1="${yy}" y2="${yy}"/>

                <text class="axis-text"
                    x="${p.l - 8}" y="${yy + 4}"
                    text-anchor="end">
                    ${currency(value)}
                </text>
            `;
        }

        const step = Math.ceil(labels.length / 7);

        labels.forEach((label, index) => {

            if (index % step === 0) {

                svg += `
                    <text class="axis-text"
                        x="${x(index)}" y="${H - 8}"
                        text-anchor="middle">
                        ${label}
                    </text>
                `;
            }
        });

        const points = values.map(
            (value, index) => `${x(index)},${y(value)}`
        );

        svg += `
            <polygon
                points="${p.l},${p.t + innerH} ${points.join(" ")} ${x(values.length - 1)},${p.t + innerH}"
                fill="url(#areaGrad)"
            />

            <polyline
                points="${points.join(" ")}"
                fill="none"
                stroke="#3f5f32"
                stroke-width="2.5"
                stroke-linejoin="round"
                stroke-linecap="round"
            />
        `;

        values.forEach((value, index) => {

            svg += `
                <circle class="dot"
                    cx="${x(index)}"
                    cy="${y(value)}"
                    r="3.5"/>

                <circle class="hit"
                    cx="${x(index)}"
                    cy="${y(value)}"
                    r="12"
                    data-tip="${labelSafe(labels[index])}: ${currency(value)}"/>
            `;
        });

        element.innerHTML = svg + "</svg>";

        bindTips(element);
    }


    // =====================================
    // BAR CHART
    // =====================================

    function barChart(element, labels, values, isCurrency = false) {

        if (!element) return;

        if (!values.length || values.every(value => !value)) {
            return empty(element);
        }

        const W = 640;
        const H = 240;

        const p = {
            l: 55,
            r: 12,
            t: 14,
            b: 32
        };

        const max = niceMax(Math.max(...values));

        const innerW = W - p.l - p.r;
        const innerH = H - p.t - p.b;

        const slot = innerW / values.length;
        const bw = Math.min(34, slot * 0.6);

        const y = value =>
            p.t + innerH * (1 - value / max);

        let svg = `<svg viewBox="0 0 ${W} ${H}">`;

        for (let g = 0; g <= 4; g++) {

            const value = max * g / 4;
            const yy = y(value);

            svg += `
                <line class="grid-line"
                    x1="${p.l}" x2="${W - p.r}"
                    y1="${yy}" y2="${yy}"/>

                <text class="axis-text"
                    x="${p.l - 8}" y="${yy + 4}"
                    text-anchor="end">
                    ${isCurrency ? currency(value) : fmt(value)}
                </text>
            `;
        }

        const step = Math.ceil(labels.length / 7);

        values.forEach((value, index) => {

            const cx = p.l + slot * index + slot / 2;
            const height = innerH * (value / max);

            svg += `
                <rect class="bar"
                    x="${cx - bw / 2}"
                    y="${p.t + innerH - height}"
                    width="${bw}"
                    height="${height}"
                    rx="4"
                    data-tip="${labelSafe(labels[index])}: ${isCurrency ? currency(value) : fmt(value)}"
                />
            `;

            if (index % step === 0) {

                svg += `
                    <text class="axis-text"
                        x="${cx}" y="${H - 8}"
                        text-anchor="middle">
                        ${labels[index]}
                    </text>
                `;
            }
        });

        element.innerHTML = svg + "</svg>";

        bindTips(element);
    }


    // =====================================
    // DONUT CHART - ORDER STATUS
    // =====================================

    function donut(element, labels, values) {

        if (!element) return;

        const total = sum(values);

        if (!total) return empty(element);

        const radius = 62;
        const circumference = 2 * Math.PI * radius;

        let offset = 0;
        let svg = `
            <svg viewBox="0 0 170 170">
                <g transform="rotate(-90 85 85)">
                    <circle cx="85" cy="85" r="${radius}"
                        fill="none"
                        stroke="#edf0e9"
                        stroke-width="22"/>
        `;

        let legend = "";

        values.forEach((value, index) => {

            const key = String(labels[index]).toLowerCase();

            const color =
                STATUS_COLORS[key] || GREENS[index % GREENS.length];

            const length = circumference * value / total;

            svg += `
                <circle cx="85" cy="85" r="${radius}"
                    fill="none"
                    stroke="${color}"
                    stroke-width="22"
                    stroke-dasharray="${length} ${circumference - length}"
                    stroke-dashoffset="${-offset}"
                    data-tip="${labels[index]}: ${value} (${Math.round(value / total * 100)}%)"
                />
            `;

            offset += length;

            legend += `
                <div>
                    <span class="dotc" style="background:${color}"></span>
                    ${labels[index]}
                    <b>${value}</b>
                </div>
            `;
        });

        svg += `
                </g>
                <text class="donut-center-num"
                    x="85" y="88"
                    text-anchor="middle">${total}</text>

                <text class="donut-center-label"
                    x="85" y="104"
                    text-anchor="middle">TOTAL</text>
            </svg>
        `;

        element.innerHTML = `
            <div class="donut-wrap">
                ${svg}
                <div class="legend">${legend}</div>
            </div>
        `;

        bindTips(element);
    }


    // =====================================
    // HORIZONTAL BARS
    // =====================================

    function hbars(element, labels, values, suffix = "") {

        if (!element) return;

        if (!values.length || !sum(values)) {
            return empty(element);
        }

        const max = Math.max(...values);
        const total = sum(values);

        element.innerHTML = values.map((value, index) => {

            const percentage = Math.round(value / total * 100);
            const width = value / max * 100;

            return `
                <div class="hbar-row">

                    <div class="hbar-top">
                        <span>${labelSafe(labels[index])}</span>
                        <b>${fmt(value)}${suffix} · ${percentage}%</b>
                    </div>

                    <div class="hbar-track">
                        <div class="hbar-fill" data-w="${width}"></div>
                    </div>

                </div>
            `;

        }).join("");

        requestAnimationFrame(() => {

            element.querySelectorAll(".hbar-fill").forEach(fill => {
                fill.style.width = fill.dataset.w + "%";
            });

        });
    }


    // =====================================
    // COMBO CHART - REPORT
    // =====================================

    function comboChart(element, labels, revenue, orders) {

        if (!element) return;

        if (
            !revenue.length ||
            (revenue.every(value => !value) && orders.every(value => !value))
        ) {
            return empty(element);
        }

        const W = 640;
        const H = 280;

        const p = {
            l: 60,
            r: 45,
            t: 16,
            b: 32
        };

        const maxR = niceMax(Math.max(0, ...revenue));
        const maxO = niceMax(Math.max(0, ...orders));

        const innerW = W - p.l - p.r;
        const innerH = H - p.t - p.b;

        const slot = innerW / revenue.length;
        const bw = Math.min(34, slot * 0.6);

        const yR = value =>
            p.t + innerH * (1 - value / maxR);

        const yO = value =>
            p.t + innerH * (1 - value / maxO);

        const cx = index =>
            p.l + slot * index + slot / 2;

        let svg = `<svg viewBox="0 0 ${W} ${H}">`;

        for (let g = 0; g <= 4; g++) {

            const yy = p.t + innerH * (1 - g / 4);

            svg += `
                <line class="grid-line"
                    x1="${p.l}" x2="${W - p.r}"
                    y1="${yy}" y2="${yy}"/>

                <text class="axis-text"
                    x="${p.l - 8}" y="${yy + 4}"
                    text-anchor="end">
                    ${currency(maxR * g / 4)}
                </text>

                <text class="axis-text"
                    x="${W - p.r + 8}" y="${yy + 4}"
                    text-anchor="start">
                    ${fmt(maxO * g / 4)}
                </text>
            `;
        }

        const step = Math.ceil(labels.length / 7);

        revenue.forEach((value, index) => {

            const height = innerH * (value / maxR);

            svg += `
                <rect class="bar"
                    x="${cx(index) - bw / 2}"
                    y="${p.t + innerH - height}"
                    width="${bw}"
                    height="${height}"
                    rx="4"
                    data-tip="${labelSafe(labels[index])} · Revenue: ${currency(value)} · Orders: ${orders[index] || 0}"
                />
            `;

            if (index % step === 0) {

                svg += `
                    <text class="axis-text"
                        x="${cx(index)}"
                        y="${H - 8}"
                        text-anchor="middle">
                        ${labels[index]}
                    </text>
                `;
            }
        });

        const points = orders.map(
            (value, index) => `${cx(index)},${yO(value)}`
        );

        svg += `
            <polyline class="combo-line"
                points="${points.join(" ")}"/>
        `;

        orders.forEach((value, index) => {

            svg += `
                <circle class="combo-dot"
                    cx="${cx(index)}"
                    cy="${yO(value)}"
                    r="3.5"/>

                <circle class="hit"
                    cx="${cx(index)}"
                    cy="${yO(value)}"
                    r="10"
                    data-tip="${labelSafe(labels[index])} · Orders: ${value} · Revenue: ${currency(revenue[index] || 0)}"
                />
            `;
        });

        element.innerHTML = svg + "</svg>";

        bindTips(element);
    }


    // =====================================
    // SAFE LABEL TEXT
    // =====================================

    function labelSafe(value) {
        return String(value ?? "")
            .replace(/[&<>"']/g, char => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[char]);
    }


    // =====================================
    // RENDER ALL CHARTS
    // =====================================

    function render() {

        const labels = last(labelsAll);
        const revenue = last(revenueAll);
        const orders = last(ordersAll);
        const reservations = last(reservationsAll);

        // Revenue summary
        if ($("revSub")) {
            $("revSub").textContent =
                `Last ${range} days · ${currency(sum(revenue))}`;
        }

        if ($("revRangeNote")) {
            $("revRangeNote").textContent =
                `Last ${range} days: ${currency(sum(revenue))}`;
        }

        if ($("resRangeNote")) {
            $("resRangeNote").textContent =
                `Last ${range} days: ${fmt(sum(reservations))}`;
        }

        if ($("reportSub")) {
            $("reportSub").textContent =
                `Last ${range} days · ${fmt(sum(orders))} orders`;
        }

        // Revenue
        lineChart($("chartRevenue"), labels, revenue);

        // Orders
        barChart($("chartOrders"), labels, orders);

        // Reservations
        barChart($("chartReservations"), labels, reservations);

        // Order status
        const status = D.status || {
            labels: [],
            values: []
        };

        donut(
            $("chartStatus"),
            status.labels,
            status.values
        );

        // Service type
        const service = D.service || {
            labels: [],
            values: []
        };

        hbars(
            $("chartService"),
            service.labels,
            service.values,
            " orders"
        );

        // Best-selling products
        const items = D.top_items || [];

        hbars(
            $("chartTopItems"),
            items.map(item => item.name),
            items.map(item => item.qty),
            " sold"
        );

        // Combined report
        comboChart(
            $("chartReport"),
            labels,
            revenue,
            orders
        );
    }


    // =====================================
    // RANGE TOGGLE - 7 / 30 DAYS
    // =====================================

    document.querySelectorAll("#rangeToggle button").forEach(button => {

        button.addEventListener("click", function () {

            document.querySelectorAll("#rangeToggle button").forEach(btn => {
                btn.classList.remove("active");
            });

            this.classList.add("active");

            const selectedRange = parseInt(this.dataset.range, 10);

            if ([7, 30].includes(selectedRange)) {
                range = selectedRange;
                render();
            }

        });

    });


    // =====================================
    // INITIAL LOAD
    // =====================================

    render();

    console.log("Aroma House Admin Panel Loaded Successfully!");

});
