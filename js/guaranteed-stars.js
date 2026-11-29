/* Shared Telegram Stars checkout for the wizard and existing order cards. */
(function () {
    'use strict';
    var configRequest = null;
    var busy = false;
    function app() { return window.App = window.App || {}; }
    function apiBase() { return (app().API_BASE || window.API_BASE || '').replace(/\/$/, ''); }
    function telegram() { return (window.Telegram && window.Telegram.WebApp) || window.tg; }
    function ru() { return String(window.currentLang || document.documentElement.lang || 'en').indexOf('ru') === 0; }
    function text(en, russian) { return ru() ? russian : en; }
    function toast(value) { if (typeof window.showToast === 'function') window.showToast(value); }
    function prices() {
        return { usd: Number(app().privateTestPriceUsd) || 23, stars: Number(app().privateTestStarsPrice) || 1800 };
    }
    function updatePrices(usd, amount, base) {
        if (!(Number(usd) > 0 && Number.isInteger(Number(amount)) && Number(amount) >= 1)) return false;
        app().privateTestPriceUsd = Number(usd);
        app().privateTestStarsPrice = Number(amount);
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
                    updatePrices(data.price_usd, data.stars_price, base);
                }
            } catch (_) { /* Visible fallback is $23 / 1800 Stars. Invoice is server-priced. */ }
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
    async function showPaidOrder(order, options) {
        var tg = telegram();
        if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
        try { localStorage.removeItem('dt_gt_wizard_draft'); } catch (_) {}
        if (options.onPaid) options.onPaid(order);
        // Telegram's callback is authoritative for UX. /mine confirms webhook persistence.
        var paidOrder = Object.assign({}, order, { status: 'paid' });
        if (typeof window.openProjectsTab === 'function') {
            await window.openProjectsTab({ order: paidOrder, focusOrderId: paidOrder.id, confirmation: true });
        } else if (typeof window.switchTab === 'function') window.switchTab('projects');
        var start = Date.now();
        for (var delay of [0, 1200, 2500]) {
            var wait = Math.max(0, start + delay - Date.now());
            if (wait) await new Promise(function (resolve) { setTimeout(resolve, wait); });
            try {
                if (typeof window.loadVisibleGuaranteedOrders !== 'function') break;
                var rows = await window.loadVisibleGuaranteedOrders(true);
                var saved = rows.find(function (row) { return Number(row.id) === Number(order.id); });
                if (saved && ['paid', 'in_progress', 'completed'].indexOf(saved.status) !== -1) {
                    if (typeof window.openProjectsTab === 'function') await window.openProjectsTab({ order: saved, focusOrderId: saved.id });
                    break;
                }
            } catch (_) { /* A confirmed payment must never trigger another invoice. */ }
        }
    }
    async function pay(payload, options) {
        options = options || {};
        if (busy) return;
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
                    testing_link: payload.testing_link, notes: payload.notes || null }))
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
            updatePrices(data.amount_usd, data.stars_amount, apiBase());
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
    window.GuaranteedStars = { prices: prices, ensureConfig: ensureConfig, pay: pay, contactManager: contactManager };
})();
