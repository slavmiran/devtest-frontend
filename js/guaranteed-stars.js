/* Shared Telegram Stars checkout for the wizard and existing order cards. */
(function () {
    'use strict';
    var configRequest = null;
    var busy = false;
    var receivedPayments = new Map();
    function app() { return window.App = window.App || {}; }
    function apiBase() { return (app().API_BASE || window.API_BASE || '').replace(/\/$/, ''); }
    function telegram() { return (window.Telegram && window.Telegram.WebApp) || window.tg; }
    function ru() { return String(window.currentLang || document.documentElement.lang || 'en').indexOf('ru') === 0; }
    function text(en, russian) { return ru() ? russian : en; }
    function toast(value) { if (typeof window.showToast === 'function') window.showToast(value); }
    function grouped(amount) {
        return String(Math.round(Number(amount) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    }
    function formatLine(stars) {
        return '⭐️ ' + grouped(stars) + ' Stars';
    }
    var topupLinks = {
        premiumBot: { url: 'https://t.me/PremiumBot', label: '@PremiumBot', method: 'openTelegramLink' },
        fragment: { url: 'https://fragment.com/stars/buy', label: 'fragment.com', method: 'openLink' }
    };
    function topupHint(locale) {
        locale = locale || (ru() ? 'ru' : 'en');
        var title = window.escapeHTML(window.t('starsTopupHelpTitle', {}, locale));
        var placeholders = { premiumBot: '{premiumBot}', fragment: '{fragment}' };
        var body = window.escapeHTML(window.t('starsTopupHelpBody', placeholders, locale)).replace(/\{(premiumBot|fragment)\}/g, function (_, key) {
            var link = topupLinks[key];
            return '<a href="' + link.url + '" data-stars-topup="' + key + '" target="_blank" rel="noopener noreferrer">' + link.label + '</a>';
        });
        return '<details class="stars-topup-help"><summary>' + title + '</summary><p>' + body + '</p></details>';
    }
    document.addEventListener('click', function (event) {
        if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        var anchor = event.target.closest && event.target.closest('a[data-stars-topup]');
        if (!anchor) return;
        var link = topupLinks[anchor.dataset.starsTopup];
        var tg = telegram();
        if (!link || !tg || typeof tg[link.method] !== 'function') return;
        try {
            tg[link.method](link.url);
            event.preventDefault();
        } catch (_) { /* Use the anchor on clients without a working bridge. */ }
    });
    function prices() {
        return {
            usd: Number(app().privateTestPriceUsd) || 20,
            stars: Number(app().privateTestStarsPrice) || 1500,
            reviewUsd: Number(app().privateTestReviewPriceUsd) || 65,
            reviewStars: Number(app().privateTestReviewStarsPrice) || 5000
        };
    }
    function updatePrices(usd, amount, base, reviewUsd, reviewStars) {
        if (!(Number(usd) > 0 && Number.isInteger(Number(amount)) && Number(amount) >= 1)) return false;
        app().privateTestPriceUsd = Number(usd);
        app().privateTestStarsPrice = Number(amount);
        if (Number(reviewUsd) > 0) app().privateTestReviewPriceUsd = Number(reviewUsd);
        if (Number.isInteger(Number(reviewStars)) && Number(reviewStars) >= 1) app().privateTestReviewStarsPrice = Number(reviewStars);
        if (!(Number(app().privateTestReviewPriceUsd) > 0)) app().privateTestReviewPriceUsd = 65;
        if (!(Number(app().privateTestReviewStarsPrice) >= 1)) app().privateTestReviewStarsPrice = 5000;
        app().privateTestStarsConfirmedApiBase = base;
        window.dispatchEvent(new CustomEvent('private-test-price-updated'));
        return true;
    }
    async function ensureConfig() {
        var base = apiBase();
        if (app().privateTestStarsConfirmedApiBase === base) return prices();
        if (configRequest && configRequest.base === base) return configRequest.promise;
        var task = { base: base };
        task.promise = (async function () {
            var controller = new AbortController(), timeout = setTimeout(function () { controller.abort(); }, 5000);
            try {
                var response = await fetch(base + '/guaranteed-test-orders/stars-config', { cache: 'no-store', signal: controller.signal });
                var data = await response.json();
                if (response.ok && data.status === 'success' && data.currency === 'XTR' && apiBase() === base) {
                    updatePrices(data.price_usd, data.stars_price, base, data.review_price_usd, data.review_stars_price);
                }
            } catch (_) { /* The invoice remains server-priced. */ }
            finally { clearTimeout(timeout); if (configRequest === task) configRequest = null; }
            return prices();
        })();
        configRequest = task;
        return task.promise;
    }
    function auth(payload) {
        if (typeof window.withInitData === 'function') return window.withInitData(payload);
        return Object.assign({}, payload, { init_data: telegram() && telegram().initData || '' });
    }
    function contactManager(name) {
        var message = text('Hi! I have a question about private testing for the app ', 'Привет! У меня вопрос по приватному тестированию приложения ') + String(name || '').trim();
        var link = 'https://t.me/garantXchange?text=' + encodeURIComponent(message);
        if (telegram() && typeof telegram().openTelegramLink === 'function') telegram().openTelegramLink(link);
        else window.open(link, '_blank', 'noopener');
    }
    function paymentContext() {
        var tg = telegram();
        var user = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
        return apiBase() + ':' + Number(user && user.id || app().userId || 0);
    }
    function protectOrder(order) {
        if (!order) return order;
        var record = receivedPayments.get(Number(order.id));
        if (!record || record.context !== paymentContext()) return order;
        if (order.refunded_at || order.status === 'cancelled') {
            receivedPayments.delete(Number(order.id));
            if (Number(app().pendingPaidOrderId) === Number(order.id)) delete app().pendingPaidOrderId;
            return order;
        }
        if (['paid', 'in_progress', 'completed'].indexOf(order.status) !== -1) {
            record.confirmed = Object.assign({}, order, { payment_confirmation_pending: false });
            record.protectUntil = Date.now() + 10000;
            if (Number(app().pendingPaidOrderId) === Number(order.id)) delete app().pendingPaidOrderId;
            return record.confirmed;
        }
        if (record.confirmed) {
            // A request started before settlement must not roll the UI back later.
            if (Date.now() < record.protectUntil) return Object.assign({}, order, record.confirmed);
            receivedPayments.delete(Number(order.id));
            return order;
        }
        return Object.assign({}, order, { payment_confirmation_pending: true });
    }
    function protectOrders(orders) {
        var rows = (Array.isArray(orders) ? orders : []).map(protectOrder);
        receivedPayments.forEach(function (record, id) {
            if (!record.confirmed && record.context === paymentContext()
                    && !rows.some(function (row) { return Number(row.id) === id; })) {
                rows.unshift(protectOrder(record.order));
            }
        });
        return rows;
    }
    function remember(order) {
        if (typeof window.rememberPrivateOrder === 'function') window.rememberPrivateOrder(order);
    }
    function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
    async function readPaidOrder(orderId, timeoutMs) {
        if (typeof window.loadVisibleGuaranteedOrders !== 'function') return null;
        var rows = await window.loadVisibleGuaranteedOrders(true, { freshRequest: true, timeoutMs: timeoutMs });
        return rows.find(function (row) {
            return Number(row.id) === Number(orderId) && ['paid', 'in_progress', 'completed'].indexOf(row.status) !== -1;
        }) || null;
    }
    async function refreshPaymentQuietly(orderId) {
        for (var attempt = 0; attempt < 2; attempt++) {
            await wait(1500);
            try {
                var saved = await readPaidOrder(orderId, 2000);
                if (saved) {
                    remember(saved);
                    var projects = document.getElementById('tab-projects');
                    if (projects && projects.classList.contains('active') && typeof window.openProjectsTab === 'function') {
                        await window.openProjectsTab({ order: saved });
                    }
                    return;
                }
            } catch (_) { /* Keep the received-payment label until reconciliation. */ }
        }
    }
    async function showPaidOrder(order, options) {
        var id = Number(order.id);
        receivedPayments.set(id, { order: order, context: paymentContext(), confirmed: null });
        app().pendingPaidOrderId = id;
        remember(protectOrder(order));
        if (options.button) options.button.textContent = text('Confirming payment…', 'Подтверждаем оплату…');
        var tg = telegram();
        if (tg && tg.HapticFeedback && typeof tg.HapticFeedback.notificationOccurred === 'function') {
            tg.HapticFeedback.notificationOccurred('success');
        }
        // Keep the wizard open until the webhook is visible, with an 8s deadline.
        var start = Date.now(), deadline = start + 8000, saved = null;
        for (var offset of [0, 500, 1500, 3000, 5500, 7500]) {
            var delay = Math.max(0, start + offset - Date.now());
            if (delay) await wait(delay);
            if (Date.now() >= deadline) break;
            try { saved = await readPaidOrder(id, Math.max(1, Math.min(1500, deadline - Date.now()))); }
            catch (_) { /* Payment is received even if status reads are unavailable. */ }
            if (saved) break;
        }
        if (!saved && Date.now() < deadline) await wait(deadline - Date.now());
        var displayed = saved || protectOrder(order);
        try { localStorage.removeItem('dt_gt_wizard_draft'); } catch (_) {}
        if (options.onPaid) options.onPaid(displayed);
        if (!saved) refreshPaymentQuietly(id).catch(function () {});
        if (typeof window.openProjectsTab === 'function') {
            await window.openProjectsTab({ order: displayed, focusOrderId: id, confirmation: true });
        } else if (typeof window.switchTab === 'function') window.switchTab('projects');
    }
    async function pay(payload, options) {
        options = options || {};
        if (busy) return;
        var known = payload.id && protectOrder(payload);
        if (known && (known.payment_confirmation_pending || ['paid', 'in_progress', 'completed'].indexOf(known.status) !== -1)) return;
        var tg = telegram();
        if (!tg || (typeof tg.openInvoice !== 'function' && typeof tg.openTelegramLink !== 'function')) {
            toast(text('Open this Mini App in Telegram to pay with Stars.', 'Откройте Mini App в Telegram для оплаты Stars.'));
            return;
        }
        busy = true;
        var button = options.button, original = button && button.textContent;
        if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); button.textContent = text('Opening invoice…', 'Открываем счёт…'); }
        var controller = new AbortController(), timeout = setTimeout(function () { controller.abort(); }, 15000);
        try {
            var response = await fetch(apiBase() + '/guaranteed-test-orders/stars-invoice', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
                body: JSON.stringify(auth({ app_name: payload.app_name, app_type: payload.app_type || 'free',
                    testing_link: payload.testing_link, notes: payload.notes || null,
                    plan: payload.plan === 'full_review' || /(?:^|;)\s*plan=full_review(?:\s*;|$)/i.test(String(payload.notes || ''))
                        ? 'full_review' : 'basic' }))
            });
            var data = await response.json();
            clearTimeout(timeout);
            if (!response.ok || data.status !== 'success' || !data.invoice_url || !data.order) {
                if (data.code === 'order_already_active') {
                    toast(text('An active order already exists for this app. Open My Projects.', 'Для приложения уже есть активный заказ. Откройте «Мои проекты».'));
                    return;
                }
                throw new Error(data.code || 'invoice_unavailable');
            }
            remember(protectOrder(data.order));
            if (options.onOrder) options.onOrder(data.order);
            if (typeof tg.openInvoice !== 'function') {
                tg.openTelegramLink(data.invoice_url);
                toast(text('Invoice opened in Telegram. Your order status will update in My Projects.', 'Счёт открыт в Telegram. Статус заказа обновится в «Моих проектах».'));
                return;
            }
            var status = await new Promise(function (resolve, reject) {
                try { tg.openInvoice(data.invoice_url, resolve); } catch (error) { reject(error); }
            });
            if (status === 'paid') {
                try { await showPaidOrder(data.order, options); }
                catch (error) { console.warn('Stars paid; dashboard refresh unavailable:', error); }
            } else if (status === 'pending') {
                toast(text('Payment is being confirmed. Check My Projects shortly.', 'Оплата подтверждается. Проверьте «Мои проекты» чуть позже.'));
            } else {
                toast(text('Payment was not completed. You can try again or contact the manager.', 'Оплата не завершена. Вы можете попробовать снова или написать менеджеру.'));
            }
        } catch (_) {
            toast(text('Could not open the Stars invoice. Please try again or contact the manager.', 'Не удалось открыть счёт Stars. Попробуйте ещё раз или напишите менеджеру.'));
        } finally {
            clearTimeout(timeout);
            busy = false;
            if (button) { button.disabled = false; button.removeAttribute('aria-busy'); button.textContent = original; }
            window.dispatchEvent(new CustomEvent('private-test-price-updated'));
        }
    }
    window.GuaranteedStars = { prices: prices, formatLine: formatLine, formatCount: grouped, ensureConfig: ensureConfig, pay: pay, contactManager: contactManager,
        protectOrder: protectOrder, protectOrders: protectOrders, topupHint: topupHint };
})();
