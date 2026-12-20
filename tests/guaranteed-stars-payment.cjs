const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'C:/Users/moska/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root = path.resolve(__dirname, '..');
const output = process.env.STARS_TEST_ARTIFACTS || path.join(root, 'artifacts', 'stars');
const link = 'https://play.google.com/apps/testing/com.fixture';
const makeOrder = (extra = {}) => ({ id: 51, user_id: 880, public_code: 'GT-26857', app_name: 'Fixture App',
    app_type: 'free', testing_link: link, amount_usd: 23, stars_amount: 1800, payment_method: 'stars', status: 'awaiting_payment', ...extra });

(async () => {
    fs.mkdirSync(output, { recursive: true });
    const context = { window: {} };
    vm.createContext(context);
    for (const language of ['ru', 'en']) vm.runInContext(fs.readFileSync(path.join(root, 'i18n', language + '.js'), 'utf8'), context);
    assert.deepEqual(Object.keys(context.window.I18NRU).sort(), Object.keys(context.window.I18NEN).sort());
    for (const file of ['js/guaranteed-test-wizard.js', 'js/guaranteed-test-offer.js', 'js/guaranteed-stars.js']) {
        assert(!/paypal\.me|pay\.hubstation|967321648|30291060|323906492761830368|442101593|8536355|\$20|upload_kind|payment_proof/i.test(fs.readFileSync(path.join(root, file), 'utf8')), file);
    }
    const browser = await chromium.launch({ headless: true, channel: 'chrome' });
    let checks = 0;
    async function fixture(language, width = 390, { failConfig = false } = {}) {
        const page = await browser.newPage({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
        page.setDefaultTimeout(5000);
        const state = { orders: [], invoices: [], reads: 0, configReads: 0, stars: 1800, failConfig, delayInvoice: 0, errors: [] };
        page.on('pageerror', error => state.errors.push(error.message));
        await page.addInitScript(language => {
            window.__API_BASE__ = 'http://fixture.local/api';
            window.invoiceCallbacks = []; window.invoiceLinks = []; window.telegramLinks = []; window.browserLinks = []; window.haptics = []; window.testToasts = [];
            window.Telegram = { WebApp: {
                initDataUnsafe: { user: { id: 880, language_code: language } }, initData: 'signed-fixture',
                themeParams: {}, colorScheme: 'dark', expand() {}, ready() {}, onEvent() {}, offEvent() {},
                BackButton: { show() {}, hide() {}, onClick() {}, offClick() {} },
                HapticFeedback: { notificationOccurred(value) { haptics.push(value); } },
                openInvoice(url, callback) { invoiceLinks.push(url); invoiceCallbacks.push(callback); },
                openTelegramLink(url) { telegramLinks.push(url); },
                openLink(url) { browserLinks.push(url); }
            } };
        }, language);
        await page.route('**/*', async route => {
            const url = new URL(route.request().url());
            if (url.pathname.endsWith('/stars-config')) {
                state.configReads++;
                return route.fulfill({ status: state.failConfig ? 503 : 200,
                    json: { status: state.failConfig ? 'error' : 'success', price_usd: 23, stars_price: state.stars, currency: 'XTR' } });
            }
            if (url.pathname.endsWith('/stars-invoice')) {
                const body = route.request().postDataJSON(); state.invoices.push(body);
                assert.equal(body.init_data, 'signed-fixture');
                assert.deepEqual(Object.keys(body).sort(), ['app_name', 'app_type', 'init_data', 'notes', 'plan', 'testing_link']);
                if (state.delayInvoice) await new Promise(resolve => setTimeout(resolve, state.delayInvoice));
                const order = makeOrder({ app_name: body.app_name, stars_amount: state.stars });
                if (!state.orders.length) state.orders.push(order);
                return route.fulfill({ json: { status: 'success', invoice_url: 'https://t.me/$fixture', order,
                    order_code: order.public_code, stars_amount: state.stars, amount_usd: 23 } });
            }
            if (url.pathname.endsWith('/guaranteed-test-orders/mine')) {
                state.reads++;
                if (state.failMine) return route.fulfill({ status: 503, json: { status: 'error' } });
                if (state.paidOnRead && state.reads >= state.paidOnRead) state.orders = state.orders.map(row => ({ ...row, status: 'paid' }));
                if (state.paidAt && Date.now() >= state.paidAt) state.orders = state.orders.map(row => ({ ...row, status: 'paid' }));
                const rows = structuredClone(state.orders);
                if (state.nextMineDelay) {
                    const delay = state.nextMineDelay; state.nextMineDelay = 0; state.delayedMineStarted = true;
                    await new Promise(resolve => setTimeout(resolve, delay));
                }
                return route.fulfill({ json: { status: 'success', orders: rows } });
            }
            if (/\/guaranteed-test-orders\/\d+\/cancel$/.test(url.pathname)) {
                state.orders = [];
                return route.fulfill({ json: { status: 'success' } });
            }
            if (url.pathname.startsWith('/api/')) return route.fulfill({ json: { status: 'success', enabled: false, events: [] } });
            if (url.hostname !== 'fixture.local') return route.fulfill({ body: '' });
            const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
            assert(file.startsWith(root + path.sep));
            return route.fulfill({ status: fs.existsSync(file) ? 200 : 404,
                contentType: ({ '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' })[path.extname(file)] || 'application/octet-stream',
                body: fs.existsSync(file) ? fs.readFileSync(file) : '' });
        });
        await page.goto('http://fixture.local/', { waitUntil: 'load' });
        await page.evaluate(language => {
            lang = language; updateTranslations(language);
            document.body.classList.remove('no-username-blocked');
            document.getElementById('no-username-overlay').classList.remove('active');
            window.showToast = value => testToasts.push(value);
        }, language);
        return { page, state };
    }
    async function payment(page) {
        await page.evaluate(() => {
            Object.assign(gtwWizardState, { appName: 'Fixture App', appType: 'free', testingLink: 'https://play.google.com/apps/testing/com.fixture' });
            showGuaranteedTestWizardPayment();
        });
    }
    async function noOverflow(page, selector) {
        assert(await page.locator(selector).evaluate(el => el.scrollWidth <= el.clientWidth + 1), selector + ' horizontal overflow');
        const forbidden = await page.locator(selector).innerText();
        assert(!/paypal|crypto|binance|bybit|крипт|реквизит|загруз.*чек|devtesthub\.app|\$20/i.test(forbidden), forbidden);
    }
    async function projectsSurface(page) {
        await page.evaluate(() => {
            window.reconcileProjectsView = () => {
                const container = document.getElementById('projects-list'); container.innerHTML = '';
                renderGuaranteedOrdersSection(container);
            };
            window.switchTab = tab => {
                document.querySelectorAll('.tab-content').forEach(el => el.classList.toggle('active', el.id === 'tab-' + tab));
                reconcileProjectsView();
            };
        });
    }
    async function showOrders(page, orders) {
        await projectsSurface(page);
        await page.evaluate(orders => {
            hideGuaranteedTestOfferModal(); hideGuaranteedTestWizardPayment();
            hideGuaranteedTestWizardStep1(); hideGuaranteedTestWizardStep2();
            window._gtActiveOrdersCache = orders;
            window._gtActiveOrdersCacheAt = Date.now();
            switchTab('projects');
        }, orders);
    }
    try {
        for (const language of ['ru', 'en']) for (const width of [360, 390, 430]) {
            const { page, state } = await fixture(language, width);
            try {
                await page.evaluate(() => showGuaranteedTestOfferModal());
                await page.waitForFunction(() => App.privateTestStarsPrice === 1800 && App.privateTestStarsConfirmedApiBase);
                assert.equal(await page.locator('#gto-price-line').innerText(), '⭐️ 1 800 Stars');
                assert.equal(await page.locator('#gto-price-line').evaluate(el => getComputedStyle(el).color), 'rgb(251, 191, 36)');
                await noOverflow(page, '#guaranteed-test-offer-overlay');
                await page.screenshot({ path: path.join(output, `${language}-${width}-offer.png`) });
                await page.evaluate(() => hideGuaranteedTestOfferModal());
                await payment(page);
                await noOverflow(page, '#guaranteed-test-wizard-payment-overlay');
                assert(await page.locator('#gtw-pay-btn').isEnabled());
                assert.equal(await page.locator('#gtw-plan-total').innerText(), '⭐️ 1 800 Stars');
                assert.equal(await page.locator('#gtw-plan-total').evaluate(el => getComputedStyle(el).color), 'rgb(251, 191, 36)');
                const hint = page.locator('#guaranteed-test-wizard-payment-overlay details.stars-topup-help');
                assert.equal(await hint.getAttribute('open'), null);
                assert.match(await hint.locator('summary').innerText(), language === 'ru' ? /без наценки сторов/ : /without store fees/);
                await hint.locator('summary').click();
                assert(await hint.locator('p').isVisible());
                await noOverflow(page, '#guaranteed-test-wizard-payment-overlay');
                assert.deepEqual(await hint.locator('a').evaluateAll(links => links.map(link => link.href)),
                    ['https://t.me/PremiumBot', 'https://fragment.com/stars/buy']);
                await hint.getByText('@PremiumBot').click();
                await hint.getByText('fragment.com').click();
                assert.deepEqual(await page.evaluate(() => [telegramLinks, browserLinks]),
                    [['https://t.me/PremiumBot'], ['https://fragment.com/stars/buy']]);
                assert.equal(state.invoices.length, 0);
                await page.locator('.gtw-review-toggle').click();
                assert.equal(await page.locator('#gtw-plan-total').innerText(), '⭐️ 5 000 Stars');
                await noOverflow(page, '#guaranteed-test-wizard-payment-overlay');
                await page.locator('#gtw-review-swap-btn').click();
                assert.equal(await page.locator('#gtw-plan-total').innerText(), '⭐️ 1 800 Stars');
                await page.locator('#gtw-review-swap-btn').click();
                assert.equal(await page.locator('#gtw-plan-total').innerText(), '⭐️ 5 000 Stars');
                await page.locator('.gtw-review-toggle').click();
                assert(!/с сопровождением|managed closed testing/.test(await page.locator('.gtw-plan-features').innerText()));
                assert.equal(await page.locator('#gtw-method-crypto, #gtw-method-paypal, #gtw-method-rub, #gtw-crypto-exit-overlay, #gtw-payment-flow-overlay, #gtw-flow-proof-input').count(), 0);
                await page.locator('#gtw-manager-btn').scrollIntoViewIfNeeded();
                await page.screenshot({ path: path.join(output, `${language}-${width}-payment.png`) });
                await page.locator('#gtw-manager-btn').click();
                const message = await page.evaluate(() => decodeURIComponent(telegramLinks.at(-1)));
                assert(message.includes('Fixture App') && !/paypal|crypto|bank|крипт|devtesthub\.app/i.test(message));
                assert(await page.evaluate(() => handleGuaranteedTestWizardBack()));
                assert(await page.locator('#guaranteed-test-wizard-step2-overlay').isVisible());
                state.orders = [makeOrder()];
                await showOrders(page, state.orders);
                const card = page.locator('[data-gt-order-id="51"]');
                await noOverflow(page, '[data-gt-order-id="51"]');
                assert.equal(await card.locator('.guaranteed-order-card__price').innerText(), '⭐️ 1 800 Stars');
                assert.equal(await card.locator('.guaranteed-order-card__price').evaluate(el => getComputedStyle(el).color), 'rgb(251, 191, 36)');
                const bounds = await card.locator('.guaranteed-order-action').evaluateAll(nodes => nodes.map(node => {
                    const rect = node.getBoundingClientRect();
                    return { x: rect.x, y: rect.y, width: rect.width, right: rect.right, bottom: rect.bottom, overflow: node.scrollWidth > node.clientWidth + 1 };
                }));
                const [pay, manager, cancel] = bounds;
                assert(!bounds.some(rect => rect.overflow));
                assert(Math.abs(pay.x - manager.x) < 1 && Math.abs(pay.right - cancel.right) < 1);
                assert(Math.abs(manager.y - cancel.y) < 1 && manager.y >= pay.bottom + 7);
                assert(cancel.x >= manager.right + 7 && Math.abs(manager.width - cancel.width) < 1);
                assert.match(await card.locator('.guaranteed-order-action--pay').innerText(), /1 800 Stars/);
                await card.screenshot({ path: path.join(output, `${language}-${width}-awaiting.png`), animations: 'disabled' });
                state.orders = [makeOrder({ status: 'paid' })];
                await showOrders(page, state.orders);
                assert.equal(await card.locator('.guaranteed-order-card__price').count(), 0);
                assert.equal(await card.locator('.guaranteed-order-action--pay').count(), 0);
                await card.screenshot({ path: path.join(output, `${language}-${width}-paid.png`), animations: 'disabled' });
                assert.deepEqual(state.errors, []);
                checks++;
            } finally { await page.close(); }
        }
        for (const status of ['cancelled', 'failed']) {
            const { page, state } = await fixture('ru');
            try {
                state.delayInvoice = 150;
                await payment(page);
                await page.evaluate(() => { document.getElementById('gtw-pay-btn').click(); document.getElementById('gtw-pay-btn').click(); });
                await page.waitForFunction(() => invoiceCallbacks.length === 1);
                assert.equal(state.invoices.length, 1);
                assert(await page.locator('#gtw-pay-btn').isDisabled());
                await page.evaluate(status => invoiceCallbacks[0](status), status);
                await page.waitForFunction(() => !document.getElementById('gtw-pay-btn').disabled);
                assert(await page.locator('#guaranteed-test-wizard-payment-overlay').isVisible());
                assert(await page.evaluate(() => testToasts.some(text => text.includes('Оплата не завершена'))));
                assert(await page.evaluate(() => !!localStorage.getItem('dt_gt_wizard_draft')));
                checks++;
            } finally { await page.close(); }
        }
        {
            const { page, state } = await fixture('en');
            try {
                await payment(page);
                await projectsSurface(page);
                await page.evaluate(() => {
                    window.stalePaymentPaints = [];
                    new MutationObserver(() => {
                        const tab = document.getElementById('tab-projects');
                        if (tab.classList.contains('active') && tab.querySelector('[onclick^="payGuaranteedOrderStars"]')) stalePaymentPaints.push(tab.innerText);
                    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
                });
                await page.locator('#gtw-pay-btn').click();
                await page.waitForFunction(() => invoiceCallbacks.length === 1);
                const before = state.reads;
                state.paidOnRead = before + 3;
                await page.evaluate(() => invoiceCallbacks[0]('paid'));
                await page.waitForFunction(() => App.pendingPaidOrderId === 51);
                assert(await page.locator('#guaranteed-test-wizard-payment-overlay').isVisible());
                assert.match(await page.locator('#gtw-pay-btn').innerText(), /Confirming payment/);
                assert(await page.locator('#gtw-pay-btn').isDisabled());
                assert.equal(await page.evaluate(() => document.getElementById('tab-projects').classList.contains('active')), false);
                await page.waitForFunction(() => !localStorage.getItem('dt_gt_wizard_draft') && document.getElementById('tab-projects').classList.contains('active'));
                assert(state.reads >= before + 3, 'wait for webhook persistence before opening projects');
                assert.equal(await page.evaluate(() => _gtActiveOrdersCache[0].status), 'paid');
                assert(await page.locator('[data-gt-order-id="51"]').isVisible());
                assert.match(await page.locator('#private-order-confirmation').innerText(), /Stars received/);
                assert(!/verify.*payment|receipt received/i.test(await page.locator('#private-order-confirmation').innerText()));
                assert.deepEqual(await page.evaluate(() => haptics), ['success']);
                state.paidOnRead = null;
                state.orders = [makeOrder()]; // Simulate a late response with a pre-settlement snapshot.
                await page.evaluate(async () => {
                    await loadVisibleGuaranteedOrders(true, { freshRequest: true });
                    await openProjectsTab();
                });
                assert.equal(await page.evaluate(() => _gtActiveOrdersCache[0].status), 'paid');
                assert.deepEqual(await page.evaluate(() => stalePaymentPaints), []);
                assert.equal(await page.locator('[data-gt-order-id="51"] .guaranteed-order-card__price').count(), 0);
                assert.deepEqual(state.errors, []);
                checks++;
            } finally { await page.close(); }
        }
        {
            const { page, state } = await fixture('ru');
            try {
                state.stars = 1;
                await payment(page);
                await page.waitForFunction(() => document.getElementById('gtw-pay-btn').textContent.includes('1 Stars'));
                assert.equal(await page.locator('#gtw-plan-total').innerText(), '⭐️ 1 Stars');
                const result = await page.evaluate(order => {
                    return [buildGuaranteedOrderCardHtml(order), buildGuaranteedOrderCardHtml({ ...order, payment_method: 'bank', stars_amount: null }),
                        buildGuaranteedOrderCardHtml({ ...order, status: 'paid' })];
                }, makeOrder({ stars_amount: 1 }));
                assert(result[0].includes('payGuaranteedOrderStars') && result[0].includes('cancelUnpaidPrivateOrder'));
                assert(!result[1].includes('payGuaranteedOrderStars') && result[1].includes('cancelUnpaidPrivateOrder'));
                for (const html of result) assert(!/upload|proof|paypal|реквизит|загруз.*чек/i.test(html));
                assert(result[2].includes('Оплачено · Подготовка команды'));
                assert(!result[2].includes('guaranteed-order-card__price'));
                for (const status of ['in_progress', 'completed']) {
                    assert(!(await page.evaluate(order => buildGuaranteedOrderCardHtml(order), makeOrder({ status }))).includes('guaranteed-order-card__price'));
                }
                await page.evaluate(() => { delete Telegram.WebApp.openInvoice; });
                await page.locator('#gtw-pay-btn').click();
                await page.waitForFunction(() => telegramLinks.includes('https://t.me/$fixture'));
                assert.equal(state.invoices.length, 1);
                checks++;
            } finally { await page.close(); }
        }
        {
            const { page } = await fixture('en', 390, { failConfig: true });
            try {
                await payment(page);
                await page.waitForFunction(() => document.getElementById('gtw-pay-btn').textContent.includes('1 500 Stars'));
                assert.equal(await page.locator('#gtw-plan-total').innerText(), '⭐️ 1 500 Stars');
                assert(await page.locator('#gtw-pay-btn').isEnabled());
                checks++;
            } finally { await page.close(); }
        }
        {
            const { page, state } = await fixture('ru', 360);
            try {
                await payment(page);
                await projectsSurface(page);
                await page.locator('#gtw-pay-btn').click();
                await page.waitForFunction(() => invoiceCallbacks.length === 1);
                state.paidAt = Date.now() + 9000;
                await page.evaluate(() => invoiceCallbacks[0]('paid'));
                await page.waitForFunction(() => document.getElementById('tab-projects').classList.contains('active'), null, { timeout: 11000 });
                const card = page.locator('[data-gt-order-id="51"]');
                assert.match(await card.innerText(), /Оплата получена · Обновляем статус/);
                assert.equal(await card.locator('[onclick^="payGuaranteedOrderStars"], [onclick^="cancelUnpaidPrivateOrder"]').count(), 0);
                assert.equal(await card.locator('.guaranteed-order-card__price').count(), 0);
                assert.equal(await page.evaluate(() => App.pendingPaidOrderId), 51);
                const before = state.invoices.length;
                await page.evaluate(() => payGuaranteedOrderStars(51, document.createElement('button')));
                assert.equal(state.invoices.length, before, 'received payment cannot open another invoice');
                await page.waitForFunction(() => _gtActiveOrdersCache[0].status === 'paid', null, { timeout: 5000 });
                assert.match(await card.innerText(), /Оплачено · Подготовка команды/);
                assert.equal(await page.evaluate(() => App.pendingPaidOrderId || null), null);
                assert.deepEqual(state.errors, []);
                checks++;
            } finally { await page.close(); }
        }
        {
            const { page, state } = await fixture('ru', 360);
            try {
                state.orders = [makeOrder()];
                await showOrders(page, state.orders);
                state.nextMineDelay = 500;
                await page.evaluate(() => { window.oldOrderRead = loadVisibleGuaranteedOrders(true, { freshRequest: true }); });
                while (!state.delayedMineStarted) await new Promise(resolve => setTimeout(resolve, 10));
                await page.locator('[onclick^="cancelUnpaidPrivateOrder"]').click();
                await page.evaluate(() => oldOrderRead);
                await page.waitForFunction(() => !document.querySelector('[data-gt-order-id="51"]'));
                assert.equal(await page.evaluate(() => _gtActiveOrdersCache.length), 0, 'late reads cannot resurrect a cancelled order');
                assert.deepEqual(state.orders, []);
                assert.deepEqual(state.errors, []);
                checks++;
            } finally { await page.close(); }
        }
        {
            const { page, state } = await fixture('en');
            try {
                await page.evaluate(() => _applyRuntimeConfig({ private_test_price_usd: 23, private_test_stars_price: 1 }));
                await payment(page);
                assert.match(await page.locator('#gtw-pay-btn').innerText(), /Pay 1 Stars/);
                assert.equal(state.configReads, 0, 'confirmed runtime config needs no second price request');
                state.orders = [makeOrder()];
                await page.evaluate(order => {
                    hideGuaranteedTestWizardPayment();
                    window._gtActiveOrdersCache = [order];
                    const button = document.createElement('button'); button.id = 'retry-order'; document.body.appendChild(button);
                    payGuaranteedOrderStars(order.id, button);
                }, makeOrder());
                await page.waitForFunction(() => invoiceCallbacks.length === 1);
                assert.equal(state.invoices.length, 1);
                await page.evaluate(() => invoiceCallbacks[0]('cancelled'));
                await page.waitForFunction(() => !document.getElementById('retry-order').disabled);
                await page.evaluate(async () => {
                    window.openProjectsTab = async () => {};
                    await cancelUnpaidPrivateOrder(51, document.getElementById('retry-order'));
                });
                assert.deepEqual(state.orders, []);
                assert.deepEqual(state.errors, []);
                checks++;
            } finally { await page.close(); }
        }
        {
            const { page, state } = await fixture('en');
            try {
                state.orders = [makeOrder(), makeOrder({ id: 52, status: 'paid' })];
                await showOrders(page, state.orders);
                state.failMine = true;
                await page.locator('[data-gt-order-id="51"] [onclick^="cancelUnpaidPrivateOrder"]').click();
                await page.waitForFunction(() => !document.querySelector('[data-gt-order-id="51"]'));
                assert(await page.locator('[data-gt-order-id="52"]').isVisible(), 'a failed refresh must preserve other orders');
                assert.equal(await page.evaluate(() => _gtActiveOrdersCache[0].id), 52);
                assert.deepEqual(state.errors, []);
                checks++;
            } finally { await page.close(); }
        }
        console.log(`Telegram Stars: ${checks} scenarios passed; RU/EN × 360/390/430px, price=1, fallback, duplicate click, cancellation, paid webhook retries, cards, manager and BackButton. Screenshots: ${output}`);
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
