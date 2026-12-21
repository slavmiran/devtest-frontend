/* SI-01 surfaces used by the existing Search Workspace. */
(function () {
    'use strict';
    const copy = {
        loading: ['Загружаем данные…', 'Loading data…'],
        unavailable: ['Сервис пока недоступен на этом окружении.', 'This service is currently unavailable in this environment.'],
        retry: ['Обновить', 'Refresh'],
        csvGuide: ['В Play Console откройте приложение → Привлечение пользователей → Эффективность страницы → Анализ магазина. Выберите период и разбивку «Поисковый запрос», затем экспортируйте отчёт.', 'In Play Console, open your app → Grow users → Store performance → Store analysis. Select a period and the Search term breakdown, then export the report.'],
        csvPrivacy: ['Файл отправляется для предпросмотра. Показатели сохранятся в проекте после подтверждения.', 'The file is sent for preview. Metrics are saved to this project after confirmation.'],
        file: ['Выбрать CSV', 'Choose CSV'],
        preview: ['Предпросмотр', 'Preview'],
        confirm: ['Подтвердить импорт', 'Confirm import'],
        reportDetails: ['В файле нет пакета или дат', 'The file has no package or dates'],
        start: ['Начало периода', 'Period start'],
        end: ['Конец периода', 'Period end'],
        bind: ['Отчёт относится к приложению', 'This report is for'],
        saved: ['Отчёт сохранён. Обновлено периодов', 'Report saved. Periods updated'],
        imported: ['Импортированные отчёты', 'Imported reports'],
        visitors: ['Посетители', 'Visitors'],
        acquisitions: ['Привлечения', 'Acquisitions'],
        conversion: ['Конверсия', 'Conversion'],
        clicks: ['Клики', 'Clicks'],
        impressions: ['Показы', 'Impressions'],
        suppressed: ['Запрос скрыт Google', 'Query withheld by Google'],
        cloud: ['Подключённые источники', 'Connected sources'],
        cloudNotConfigured: ['Для проекта ещё не настроен доступ к Cloud Storage.', 'Cloud Storage access is not configured for this project.'],
        cloudConnect: ['Проверить доступ и подключить', 'Verify access and connect'],
        cloudSync: ['Синхронизировать сейчас', 'Sync now'],
        cloudDisconnect: ['Отключить источник', 'Disconnect source'],
        cloudStatus: ['Последняя успешная синхронизация', 'Last successful sync'],
        cloudRemaining: ['Файлов осталось', 'Files remaining'],
        cloud_cooldown: ['Следующая синхронизация доступна позже.', 'Sync will be available later.'],
        sandbox: ['Sandbox · демонстрационные данные', 'Sandbox · demonstration data'],
        observed: ['Наблюдаемая выдача для выбранной страны и языка. Порядок на устройстве может отличаться.', 'Observed results for the selected country and language. Results on a device can differ.'],
        estimated: ['Семантика и пересечения по данным внешнего исследования.', 'Keywords and overlaps from external research.'],
        query: ['Поисковый запрос', 'Search query'],
        country: ['Страна', 'Country'],
        language: ['Язык', 'Language'],
        run: ['Запустить', 'Run search'],
        check: ['Проверить статус', 'Check status'],
        pending: ['Запрос в очереди. Результат может появиться позже.', 'Request queued. Results may take a while.'],
        submitting: ['Запрос отправляется.', 'Submitting request.'],
        position: ['Наблюдаемая позиция', 'Observed position'],
        missing: ['Не найдено в TOP', 'Not found in TOP'],
        empty: ['Пустая выдача', 'No search results'],
        observedDepth: ['Наблюдаемая глубина', 'Observed depth'],
        latest: ['Последнее измерение', 'Latest measurement'],
        dataAt: ['Дата данных', 'Data as of'],
        fetched: ['Получено', 'Retrieved'],
        noHistory: ['История пока пуста.', 'No measurements yet.'],
        add: ['Добавить в черновик маршрута', 'Add to route draft'],
        request_limit: ['Лимит запросов исчерпан или очередь заполнена. Повторите позже.', 'The request limit or queue capacity has been reached. Try again later.'],
        budget_limit: ['Лимит внешних расходов исчерпан.', 'The external spending limit has been reached.'],
        provider_paused: ['Новые запросы временно приостановлены.', 'New requests are temporarily paused.'],
        rate_limited: ['Источник ограничил запросы. Повторите позже.', 'The source has rate-limited requests. Try again later.'],
        parse_error: ['Не удалось распознать выдачу.', 'The results could not be read.'],
        network_error: ['Соединение с источником прервалось.', 'The connection to the source was interrupted.'],
        submission_unknown: ['Источник не подтвердил отправку. Автоповтор отключён.', 'The source did not confirm submission. Automatic retry is disabled.'],
        invalid_query: ['Введите запрос длиной до 80 символов.', 'Enter a query of up to 80 characters.'],
        csv_confirm_package: ['Укажите, что отчёт относится к показанному пакету.', 'Confirm that the report belongs to the displayed package.'],
        csv_package_mismatch: ['Пакет в отчёте отличается от пакета проекта.', 'The report package differs from the project package.'],
        csv_period: ['Проверьте даты отчётного периода.', 'Check the dates of the report period.'],
        csv_schema: ['Выберите CSV с поисковыми запросами или географией и метриками страницы.', 'Choose a CSV with search terms or geography and store listing metrics.'],
        csv_empty: ['В отчёте нет подходящих строк.', 'No supported rows in this report.'],
        csv_size: ['Размер CSV должен быть до 2 МБ.', 'The CSV must be no larger than 2 MB.'],
        csv_row_limit: ['В одном CSV допускается до 5 000 строк. Экспортируйте более короткий период.', 'The CSV can contain up to 5,000 rows. Export a shorter period.'],
        cloud_access_denied: ['Доступ на чтение к отчётам не подтверждён.', 'Read access to the reports could not be verified.'],
        cloud_no_reports: ['В подключаемом бакете нет поддерживаемых отчётов проекта.', 'No supported reports for this project in the configured bucket.'],
        shared_queries: ['Общие запросы', 'Shared queries'],
        info: ['Карточка в Google Play', 'Google Play listing'],
        reviews: ['Оценки в выборке отзывов', 'Ratings in the review sample'],
    };
    const t = key => (copy[key] || copy.unavailable)[window.lang === 'en' ? 1 : 0];
    const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);
    const methods = {rank: 'swResRank', related: 'swResRelated', apps: 'swResApps', web: 'swWebResearch'};
    const label = mode => methods[mode] ? LiveCampaignWizardView.text(methods[mode]) :
        ['info', 'reviews'].includes(mode) ? t(mode) : mode;
    const button = (action, title, disabled = false, primary = false) =>
        '<button type="button" class="' + (primary ? 'sw-primary-btn' : 'sw-action-chip') +
        '" data-lcw-action="si-' + action + '"' + (disabled ? ' disabled' : '') + '>' + esc(t(title)) + '</button>';
    const note = (text, error = false) => '<p class="' + (error ? 'sw-inline-error' : 'sw-hint') +
        '" role="' + (error ? 'alert' : 'status') + '">' + esc(text) + '</p>';
    const stamp = value => value ? new Date(value).toLocaleString(window.lang === 'en' ? 'en' : 'ru') : '—';
    const state = ctx => ctx.searchIntelligence ||= {};

    async function request(s, path, body, file) {
        const endpoint = String(window.API_BASE || '/api').replace(/\/$/, '') +
            '/apps/' + Number(s.draft.appId) + '/search-intelligence/' + path;
        const options = file
            ? {headers: {'Content-Type': 'application/octet-stream', 'X-Telegram-Init-Data': s.actor}, body: file}
            : {headers: {'Content-Type': 'application/json'}, body: JSON.stringify({...body, init_data: s.actor})};
        const response = await fetch(endpoint, {...options, method: 'POST', cache: 'no-store',
            signal: AbortSignal.timeout(90000)});
        const data = await response.json();
        if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'unavailable');
        return data;
    }

    function ensure(s, update, force = false) {
        const si = state(s.context);
        if (si.loading || (!force && si.workspace)) return;
        si.loading = true;
        si.error = '';
        request(s, 'workspace').then(data => { si.workspace = data; })
            .catch(error => { si.error = error.message; })
            .finally(() => { si.loading = false; update(); });
    }

    function result(job, compact = false) {
        const observation = job.observation;
        const params = job.request || {};
        if (!observation) return note(t(job.state), !['submitting', 'pending'].includes(job.state));
        const scope = [params.query || label(params.method), params.country, params.language].filter(Boolean).join(' · ');
        let detail = observation.quality === 'sandbox' ? t('sandbox') : '';
        if (job.source_mode === 'live' && params.method === 'rank') {
            detail = job.position ? t('position') + ' #' + job.position : observation.observed_depth
                ? t('missing') + ' ' + observation.observed_depth : t('empty');
        }
        const rows = observation.items || [];
        const list = compact ? '' : rows.map(row => {
            const title = row.query || row.title || row.package || row.domain || (row.rating + ' / 5');
            const subtitle = [row.package && row.package !== title && row.package,
                row.shared_queries != null && t('shared_queries') + ' ' + row.shared_queries,
                row.package && row.rating != null && row.rating + ' / 5'].filter(Boolean).join(' · ');
            const add = row.query && observation.mode === 'live'
                ? '<button type="button" class="sw-action-chip" data-lcw-action="si-add" data-keyword-text="' +
                  esc(row.query) + '">' + esc(t('add')) + '</button>' : '';
            return '<div class="sw-kv-pad"><strong>' + esc((row.rank ? '#' + row.rank + ' · ' : '') + title) +
                '</strong>' + (subtitle ? note(subtitle) : '') + add + '</div>';
        }).join('');
        return '<div class="sw-group-card"><div class="sw-kv-pad"><strong>' + esc(scope) +
            '</strong>' + (detail ? note(detail) : '') + note(t('fetched') + ' · ' + stamp(observation.retrieved_at)) +
            (observation.data_at ? note(t('dataAt') + ' · ' + stamp(observation.data_at)) : '') +
            (params.method === 'rank' && observation.mode !== 'sandbox'
                ? note(t('observedDepth') + ' · ' + observation.observed_depth + ' / ' + observation.depth) : '') +
            '</div>' + list + '</div>';
    }

    function options(values, current) {
        return values.map(value => '<option' + (value === current ? ' selected' : '') + '>' + esc(value) + '</option>').join('');
    }

    function measureView(ctx, mode) {
        const si = state(ctx), workspace = si.workspace;
        if (!workspace) return waiting(si);
        if (mode === 'history') return workspace.history.length
            ? workspace.history.map(job => job.observation ? result(job, true) :
                note([job.request.query || label(job.request.method), job.request.country, job.request.language,
                    t(job.state)].join(' · '))).join('') : note(t('noHistory'));
        if (workspace.mode === 'off') return note(t('unavailable')) + button('refresh', 'retry');
        const input = si[mode] ||= {country: 'US', language: 'en', query: ''};
        const markets = workspace.markets;
        const needsQuery = ['rank', 'web'].includes(mode);
        const job = input.job;
        return '<div class="sw-group-card">' + (needsQuery
            ? '<label class="sw-field"><span>' + esc(t('query')) + '</span><input class="sw-input" maxlength="80" data-si-input="query" value="' +
              esc(input.query) + '"></label>' : '') +
            '<label class="sw-field"><span>' + esc(t('country')) + '</span><select class="sw-input" data-si-input="country">' +
            options(Object.keys(markets), input.country) + '</select></label>' +
            '<label class="sw-field"><span>' + esc(t('language')) + '</span><select class="sw-input" data-si-input="language">' +
            options(markets[input.country], input.language) + '</select></label></div>' +
            (workspace.mode === 'sandbox' ? note(t('sandbox')) :
                ['rank', 'web', 'related', 'apps'].includes(mode)
                    ? note(t(mode === 'rank' || mode === 'web' ? 'observed' : 'estimated')) : '') +
            button('measure', job && ['pending', 'submitting'].includes(job.state) ? 'check' : 'run', si.busy, true) +
            (input.error ? note(t(input.error), true) : '') + (job ? result(job) : '');
    }

    function waiting(si) {
        return si.loading ? note(t('loading')) :
            note(t(si.error || 'unavailable'), !!si.error) + button('refresh', 'retry');
    }

    function reportRows(rows, allowAdd) {
        return rows.map(row => {
            const values = Object.entries(row.metrics).filter(([, value]) => value != null).map(([key, value]) =>
                t(key) + ' ' + (key === 'conversion' ? (100 * value).toLocaleString(undefined, {maximumFractionDigits: 4}) + '%' : value));
            const caption = [row.query_suppressed ? t('suppressed') : row.query, row.country, row.language, row.start]
                .filter(Boolean).join(' · ');
            return '<div class="sw-kv-pad">' + (caption ? '<strong>' + esc(caption) + '</strong>' : '') +
                note(values.join(' · ')) +
                (allowAdd && row.query && !row.query_suppressed
                    ? '<button type="button" class="sw-action-chip" data-lcw-action="si-add" data-keyword-text="' +
                    esc(row.query) + '">' + esc(t('add')) + '</button>' : '') + '</div>';
        }).join('');
    }

    function playData(ctx) {
        const si = state(ctx), ws = si.workspace;
        if (!ws) return waiting(si);
        const file = si.file;
        const preview = si.preview;
        const reports = ws.reports || [];
        const cloud = ws.cloud;
        return note(t('csvGuide')) +
            '<input type="file" hidden accept=".csv,text/csv,text/tab-separated-values" data-lcw-csv>' +
            button('file', 'file', si.busy) + (file ? note(file.name) : '') +
            '<details class="sw-listing-ref"' + (['csv_confirm_package', 'csv_period'].includes(si.csvError) ? ' open' : '') +
            '><summary>' + esc(t('reportDetails')) + '</summary>' +
            '<label class="sw-field"><span>' + esc(t('start')) + '</span><input class="sw-input" type="date" data-si-input="start" value="' + esc(si.start) + '"></label>' +
            '<label class="sw-field"><span>' + esc(t('end')) + '</span><input class="sw-input" type="date" data-si-input="end" value="' + esc(si.end) + '"></label>' +
            '<label class="sw-kv-pad"><input type="checkbox" data-si-input="bind"' + (si.bind ? ' checked' : '') +
            '> ' + esc(t('bind') + ' ' + ws.package) + '</label></details>' + note(t('csvPrivacy')) +
            button('preview', 'preview', !file || si.busy) +
            (si.csvError ? note(t(si.csvError), true) : '') +
            (preview ? '<div class="sw-group-card"><div class="sw-kv-pad"><strong>' +
                esc(preview.package + ' · ' + preview.start + ' – ' + preview.end) + '</strong>' +
                note(String(preview.row_count) + ' · ' + preview.breakdown) + '</div>' +
                reportRows(preview.rows, false) + '</div>' + button('confirm', 'confirm', si.busy, true) : '') +
            (si.saved != null ? note(t('saved') + ' · ' + si.saved) : '') +
            (reports.length ? '<details class="sw-listing-ref"><summary>' + esc(t('imported')) + '</summary>' +
                reports.map(report => '<details class="sw-listing-ref"><summary>' +
                    esc((report.source === 'play_console_gcs' ? 'Cloud Storage' : 'CSV') + ' · ' +
                        report.period_start + ' – ' + report.period_end) + '</summary>' +
                    note(t('fetched') + ' · ' + stamp(report.imported_at)) + reportRows(report.rows, true) + '</details>').join('') +
            '</details>' : '') +
            (ws.mode !== 'off' ? ['info', 'reviews'].map(mode =>
                '<button type="button" class="sw-tool-row is-plain" data-lcw-action="open-research" data-research="' +
                mode + '"><span class="sw-tool-copy"><strong>' + esc(label(mode)) + '</strong></span></button>'
            ).join('') : '') +
            '<details class="sw-listing-ref"' + (si.cloudOpen ? ' open' : '') + '><summary>' + esc(t('cloud')) + '</summary>' +
            (cloud.connected ? note(t('cloudStatus') + ' · ' + stamp(cloud.last_success_at)) +
                button('sync', 'cloudSync', si.busy) : cloud.available ? button('connect', 'cloudConnect', si.busy)
                : note(t('cloudNotConfigured'))) +
            (cloud.binding_present ? button('disconnect', 'cloudDisconnect', si.busy) : '') +
            (si.remaining != null ? note(t('cloudRemaining') + ' · ' + si.remaining) : '') +
            (si.cloudError ? note(t(si.cloudError), true) : '') + '</details>';
    }

    function setInput(s, el, redraw) {
        const key = el.dataset.siInput;
        if (!key) return false;
        const si = state(s.context), mode = s.context.sourceSubView?.mode;
        if (mode === 'play_data') {
            si[key] = key === 'bind' ? el.checked : el.value;
            if (si.preview) { si.preview = null; redraw(); }
        } else if (si[mode]) {
            si[mode][key] = el.value;
            si[mode].job = null;
            if (key === 'country') {
                si[mode].language = si.workspace.markets[el.value][0];
                redraw();
            }
        }
        return true;
    }

    function setFile(s, file) {
        const si = state(s.context);
        si.file = file;
        si.preview = null;
        si.saved = null;
        si.csvError = '';
    }

    async function act(s, action, redraw) {
        const si = state(s.context), mode = s.context.sourceSubView?.mode;
        if (action === 'refresh') { ensure(s, redraw, true); redraw(); return; }
        if (action === 'file') { s.layer.querySelector('[data-lcw-csv]')?.click(); return; }
        if (si.busy) return;
        si.busy = true;
        redraw();
        const group = action === 'measure' ? si[mode] :
            ({preview: 'csvError', confirm: 'csvError'}[action] ? si : null);
        const errorKey = action === 'measure' ? 'error' : group ? 'csvError' : 'cloudError';
        const target = group || si;
        target[errorKey] = '';
        try {
            if (action === 'measure') {
                const {query, country, language} = group;
                group.job = await request(s, 'measure', {method: mode, query, country, language, mode: si.workspace.mode});
                if (group.job.observation) ensure(s, redraw, true);
            } else if (group) {
                const query = new URLSearchParams({start: si.start || '', end: si.end || '',
                    bind_package: !!si.bind, confirmation: action === 'confirm' ? si.preview.fingerprint : ''});
                const data = await request(s, 'console/csv?' + query, null, si.file);
                si.preview = action === 'preview' ? data : null;
                if (action === 'confirm') {
                    si.saved = data.changed_periods;
                    si.file = null;
                    ensure(s, redraw, true);
                }
            } else {
                si.cloudOpen = true;
                const data = await request(s, 'console/cloud/' + action);
                si.remaining = data.remaining_files;
                ensure(s, redraw, true);
            }
        } catch (error) {
            target[errorKey] = error.message;
        } finally {
            si.busy = false;
            redraw();
        }
    }

    function seed(s, query) {
        const si = state(s.context);
        si.rank ||= {country: 'US', language: 'en', query: ''};
        si.rank.query = query;
        si.rank.job = null;
    }

    window.LiveSearchIntelligence = {ensure, playData, measureView, setInput, setFile, act, seed, label};
})();
