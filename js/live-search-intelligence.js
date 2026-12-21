/* SI-01 surfaces used by the existing Search Workspace. */
(function () {
    'use strict';
    const copy = {
        loading: ['Загружаем данные…', 'Loading data…'],
        unavailable: ['Сервис пока недоступен на этом окружении.', 'This service is currently unavailable in this environment.'],
        retry: ['Обновить', 'Refresh'],
        csvGuide: ['Откройте отчёты об эффективности страницы приложения. Загрузите совместимый CSV, если он доступен. Для помесячной выгрузки используйте «Отчёты по приложениям → Статистика».', 'Open your app’s store performance reports and download a compatible CSV if available. For monthly files use Play apps reports → Statistics.'],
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
        suppressedSource: ['Источник объединён Google', 'Source grouped by Google'],
        cloud: ['Подключённые источники', 'Connected sources'],
        cloudNotConfigured: ['Для проекта ещё не настроен доступ к Cloud Storage.', 'Cloud Storage access is not configured for this project.'],
        cloudConnect: ['Проверить доступ и подключить', 'Verify access and connect'],
        cloudSync: ['Синхронизировать сейчас', 'Sync now'],
        cloudDisconnect: ['Отключить источник', 'Disconnect source'],
        cloudStatus: ['Последняя успешная синхронизация', 'Last successful sync'],
        cloudRemaining: ['Файлов осталось', 'Files remaining'],
        cloud_cooldown: ['Следующая синхронизация доступна позже.', 'Sync will be available later.'],
        sandbox: ['Sandbox · демонстрационные данные', 'Sandbox · demonstration data'],
        sandboxMode: ['Новые проверки в Sandbox', 'New checks run in Sandbox'],
        savedLive: ['Сохранённое реальное измерение', 'Saved live measurement'],
        observed: ['Наблюдаемая выдача для выбранной страны и языка. Порядок на устройстве может отличаться.', 'Observed results for the selected country and language. Results on a device can differ.'],
        estimated: ['Семантика и пересечения по данным внешнего исследования.', 'Keywords and overlaps from external research.'],
        query: ['Поисковый запрос', 'Search query'],
        country: ['Страна', 'Country'],
        language: ['Язык', 'Language'],
        run: ['Запустить', 'Run search'],
        pending: ['Запрос в очереди. Результат может появиться позже.', 'Request queued. Results may take a while.'],
        submitting: ['Запрос отправляется.', 'Submitting request.'],
        expired: ['Источник не завершил замер вовремя.', 'The source did not finish the measurement in time.'],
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
        research: ['Поисковые исследования', 'Search research'],
        watched: ['Отслеживаемые', 'Tracked'],
        top10: ['В TOP 10', 'In TOP 10'],
        improved: ['Улучшились', 'Improved'],
        noObservation: ['Пока нет замера', 'No observation yet'],
        startWatching: ['Отслеживать', 'Track'],
        stopWatching: ['Убрать из отслеживания', 'Stop tracking'],
        watch_limit: ['Достигнут лимит в 50 запросов.', 'The 50-query limit has been reached.'],
        watchHint: ['Отслеживание сохраняет запрос здесь. Замеры запускаются вручную.', 'Tracking saves a query here. Measurements are started manually.'],
        activeSource: ['Независимые данные доступны', 'Independent data available'],
        inactiveSource: ['Независимый источник выключен', 'Independent source is off'],
        suggestions: ['Подбор запросов', 'Find keywords'],
        ownKeywords: ['Ключи моего приложения', 'My app’s keywords'],
        details: ['История позиции и выдача', 'Position history and results'],
        improvement: ['Изменение позиции', 'Position change'],
        route: ['Ключ маршрута', 'Route keyword'],
        estimatedRank: ['Позиция в базе источника', 'Position in the source database'],
        popularity: ['Оценочная популярность', 'Estimated popularity'],
        monthly: ['Оценки по месяцам', 'Monthly estimates'],
        competitorQueries: ['Исследовать запросы', 'Research keywords'],
        shared_top10: ['Общие ключи в TOP 10', 'Shared TOP 10 keywords'],
        consoleLink: ['Открыть Google Play Console', 'Open Google Play Console'],
        consoleHelp: ['Справка об отчётах', 'Reporting help'],
        otherOnly: ['Google объединил данные в «Other». Если скрыт источник, объём поискового трафика по этой строке неизвестен. Доступные показатели можно импортировать, а отдельные ключи проверить в поисковых исследованиях.', 'Google grouped data under “Other”. If the traffic source was withheld, search traffic for that row is unknown. Import the available metrics or investigate terms in Search research.'],
        provider_access: ['Источник отклонил доступ. Повтор позже после проверки подключения.', 'The source denied access. Retry after checking the connection.'],
        account_verification: ['Источник требует подтверждения учётной записи.', 'The source requires account verification.'],
        confirmRoute: ['Добавить этот запрос в черновик маршрута?', 'Add this query to the route draft?'],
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
    const normalizedQuery = value => String(value || '').trim().replace(/\s+/g, ' ').normalize('NFC');
    const locale = si => si.locale ||= {country: 'US', language: 'en'};
    const active = job => ['submitting', 'pending'].includes(job?.state);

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
        request(s, 'workspace').then(data => {
            si.workspace = data;
            for (const method of [...Object.keys(methods), 'info', 'reviews']) {
                const current = si[method];
                if (!current?.job?.id) continue;
                const saved = data.history.find(job => job.id === current.job.id);
                if (saved) current.job = saved;
            }
            if (data.history.some(active) && !si.pollTimer) {
                si.pollTimer = setTimeout(() => {
                    si.pollTimer = null;
                    if (s.layer.isConnected && s.context.sourceSubView?.type === 'research') {
                        ensure(s, update, true);
                        if (s.context.sourceSubView.mode === 'menu') readResearch(s, update);
                    }
                }, 12000);
            }
        })
            .catch(error => { si.error = error.message; })
            .finally(() => { si.loading = false; update(); });
    }

    function readResearch(s, update, query = null) {
        const si = state(s.context);
        const market = locale(si);
        const phrase = query === null ? null : normalizedQuery(query).slice(0,80);
        if (phrase === '') return;
        const key = JSON.stringify([market.country, market.language, phrase]);
        si.research ||= {};
        const slot = si.research[key] ||= {};
        if (slot.loading) return;
        slot.loading = true;
        slot.error = '';
        request(s, 'research', {...market, query: phrase}).then(data => { slot.data = data; })
            .catch(error => { slot.error = error.message; })
            .finally(() => { slot.loading = false; update(); });
    }

    function researchState(si, query = null) {
        const market = locale(si);
        return si.research?.[JSON.stringify([market.country, market.language,
            query === null ? null : normalizedQuery(query).slice(0,80)])] || {};
    }

    function jobsFor(si, mode, input) {
        const {country, language} = locale(si);
        const query = ['rank', 'web'].includes(mode) ? normalizedQuery(input.query) : '';
        return (si.workspace?.history || []).filter(job => {
            const params = job.request || {};
            return params.method === mode && params.country === country && params.language === language &&
                params.query === query && (mode !== 'related' || params.package === (input.target || si.workspace.package));
        });
    }

    function result(job) {
        const observation = job.observation;
        const params = job.request || {};
        if (!observation) return '<div data-si-result>' + note(t(job.state), !['submitting', 'pending'].includes(job.state)) + '</div>';
        const scope = [params.query || label(params.method), params.country, params.language].filter(Boolean).join(' · ');
        let detail = observation.quality === 'sandbox' ? t('sandbox') : '';
        if (job.source_mode === 'live' && params.method === 'rank') {
            detail = job.position ? t('position') + ' #' + job.position : observation.observed_depth
                ? t('missing') + ' ' + observation.observed_depth : t('empty');
        }
        const rows = observation.items || [];
        const list = rows.map(row => {
            const title = row.query || row.title || row.package || row.domain || (row.rating + ' / 5');
            const subtitle = [row.package && row.package !== title && row.package,
                row.shared_queries != null && t('shared_queries') + ' ' + row.shared_queries,
                row.shared_top10 != null && t('shared_top10') + ' ' + row.shared_top10,
                row.estimated_rank != null && t('estimatedRank') + ' #' + row.estimated_rank,
                row.popularity_estimate != null && t('popularity') + ' ' + row.popularity_estimate.toLocaleString(),
                row.package && row.rating != null && row.rating + ' / 5'].filter(Boolean).join(' · ');
            const add = row.query && observation.mode === 'live'
                ? '<button type="button" class="sw-action-chip" data-lcw-action="si-add" data-keyword-text="' +
                  esc(row.query) + '">' + esc(t('add')) + '</button>' : '';
            const watch = row.query && observation.mode === 'live' ? watchButton(row.query) : '';
            const competitor = params.method === 'apps' && row.package && observation.mode === 'live'
                ? '<button type="button" class="sw-action-chip" data-lcw-action="open-research" data-research="related" data-si-target="' +
                  esc(row.package) + '">' + esc(t('competitorQueries')) + '</button>' : '';
            const updated = [row.rank_at && t('estimatedRank') + ' · ' + stamp(row.rank_at),
                row.popularity_at && t('popularity') + ' · ' + stamp(row.popularity_at)].filter(Boolean).join(' / ');
            const months = row.monthly_popularity?.filter(item => item.popularity_estimate != null) || [];
            return '<div class="sw-kv-pad si-result-row"><strong>' + esc((row.rank ? '#' + row.rank + ' · ' : '') + title) +
                '</strong>' + (subtitle ? note(subtitle) : '') + (updated ? note(updated) : '') +
                (months.length ? '<details><summary>' + esc(t('monthly')) + '</summary>' +
                    note(months.map(month => month.year + '-' + String(month.month).padStart(2,'0') +
                        ' · ' + month.popularity_estimate.toLocaleString()).join(' / ')) + '</details>' : '') +
                '<div class="si-actions">' + watch + add + competitor + '</div></div>';
        }).join('');
        return '<div class="sw-group-card" data-si-result><div class="sw-kv-pad"><strong>' + esc(scope) +
            '</strong>' + (detail ? note(detail) : '') + note(t('fetched') + ' · ' + stamp(observation.retrieved_at)) +
            (observation.data_at ? note(t('dataAt') + ' · ' + stamp(observation.data_at)) : '') +
            (params.method === 'rank' && observation.mode !== 'sandbox'
                ? note(t('observedDepth') + ' · ' + observation.observed_depth + ' / ' + observation.depth) : '') +
            '</div>' + list + '</div>';
    }

    function options(values, current) {
        return values.map(value => '<option' + (value === current ? ' selected' : '') + '>' + esc(value) + '</option>').join('');
    }

    function marketControls(si) {
        const market = locale(si), markets = si.workspace.markets;
        return '<div class="si-locale"><label class="sw-field"><span>' + esc(t('country')) +
            '</span><select class="sw-input" data-si-input="country">' + options(Object.keys(markets), market.country) +
            '</select></label><label class="sw-field"><span>' + esc(t('language')) +
            '</span><select class="sw-input" data-si-input="language">' +
            options(markets[market.country], market.language) + '</select></label></div>';
    }

    function watchButton(query, watched = false, disabled = false) {
        return '<button type="button" class="sw-action-chip" data-lcw-action="si-watch" data-si-query="' + esc(query) +
            '" data-si-enable="' + String(!watched) + '"' + (disabled ? ' disabled' : '') + '>' +
            esc(t(watched ? 'stopWatching' : 'startWatching')) + '</button>';
    }

    function measureView(ctx, mode) {
        const si = state(ctx), workspace = si.workspace;
        if (!workspace) return waiting(si);
        if (mode === 'history') {
            const all = [...(workspace.live_history || []), ...workspace.history];
            return all.length ? all.map(job => {
                const params = job.request || {};
                const title = [params.query || label(params.method), params.country, params.language,
                    job.source_mode === 'sandbox' && 'Sandbox'].filter(Boolean).join(' · ');
                return '<details class="sw-listing-ref"><summary>' + esc(title) + '</summary>' + result(job) + '</details>';
            }).join('') : note(t('noHistory'));
        }
        const input = si[mode] ||= {query: ''};
        const needsQuery = ['rank', 'web'].includes(mode);
        const savedJobs = jobsFor(si, mode, input);
        const job = input.job || savedJobs[0];
        const previous = active(job) || (job && !job.observation) ? savedJobs.find(item => item.observation) : null;
        const {country, language} = locale(si);
        const retained = workspace.mode === 'sandbox' && mode === 'rank' && (workspace.live_history || []).find(item =>
            item.observation && item.request.method === 'rank' && item.request.query === normalizedQuery(input.query) &&
            item.request.country === country && item.request.language === language);
        const rankView = mode === 'rank' && input.query
            ? window.LiveSearchResearchView.keyInsight(ctx, input.query, true) : '';
        return '<div class="sw-group-card">' + (needsQuery
            ? '<label class="sw-field"><span>' + esc(t('query')) + '</span><input class="sw-input" maxlength="80" data-si-input="query" value="' +
              esc(input.query) + '"></label>' : '') +
            marketControls(si) + '</div>' +
            (input.target ? note(input.target) : '') +
            (workspace.mode === 'sandbox' ? note(t('sandboxMode')) :
                ['rank', 'web', 'related', 'apps'].includes(mode)
                    ? note(t(mode === 'rank' || mode === 'web' ? 'observed' : 'estimated')) : '') +
            (workspace.mode === 'off' ? note(t('unavailable')) : active(job) ? note(t('pending')) :
                button('measure', 'run', si.busy, true)) +
            (input.error ? note(t(input.error), true) : '') + rankView +
            (job && !active(job) ? result(job) : '') + (previous ? result(previous) : '') +
            (retained ? '<div class="sw-group-head"><span>' + esc(t('savedLive')) +
                '</span></div>' + result(retained) : '');
    }

    function waiting(si) {
        return si.loading ? note(t('loading')) :
            note(t(si.error || 'unavailable'), !!si.error) + button('refresh', 'retry');
    }

    function reportRows(rows, allowAdd) {
        return rows.map(row => {
            const values = Object.entries(row.metrics).filter(([, value]) => value != null).map(([key, value]) =>
                t(key) + ' ' + (key === 'conversion' ? (100 * value).toLocaleString(undefined, {maximumFractionDigits: 4}) + '%' : value));
            const traffic = row.traffic && /^(other|\(other\)|другое|прочее|другие)$/i.test(row.traffic)
                ? t('suppressedSource') : row.traffic;
            const caption = [traffic, row.query_suppressed ? t('suppressed') : row.query, row.country, row.language, row.start]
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
        return note(t('csvGuide')) + '<div class="si-actions"><a class="sw-action-chip" href="https://play.google.com/console/" target="_blank" rel="noopener noreferrer">' +
            esc(t('consoleLink')) + '</a><a class="sw-action-chip" href="https://support.google.com/googleplay/android-developer/answer/6135870" target="_blank" rel="noopener noreferrer">' +
            esc(t('consoleHelp')) + '</a></div>' +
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
                reportRows(preview.rows, false) + '</div>' +
                (preview.only_suppressed_terms ? note(t('otherOnly')) +
                    '<button type="button" class="sw-action-chip" data-lcw-action="open-research" data-research="menu">' +
                    esc(t('research')) + '</button>' : '') + button('confirm', 'confirm', si.busy, true) : '') +
            (si.saved != null ? note(t('saved') + ' · ' + si.saved) : '') +
            (reports.length ? '<details class="sw-listing-ref"><summary>' + esc(t('imported')) + '</summary>' +
                reports.map(report => '<details class="sw-listing-ref"><summary>' +
                    esc((report.source === 'play_console_gcs' ? 'Cloud Storage' : 'CSV') + ' · ' +
                        report.period_start + ' – ' + report.period_end) + '</summary>' +
                    note(t('fetched') + ' · ' + stamp(report.imported_at)) +
                    (report.only_suppressed_terms ? note(t('otherOnly')) : '') + reportRows(report.rows, true) + '</details>').join('') +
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
        if (['country','language'].includes(key)) {
            const market = locale(si);
            market[key] = el.value;
            if (key === 'country') market.language = si.workspace.markets[el.value][0];
            Object.keys(methods).concat(['info','reviews']).forEach(name => {
                if (si[name]) { si[name].job = null; si[name].error = ''; }
            });
            if (mode === 'menu') readResearch(s, redraw);
            else if (mode === 'rank' && si.rank?.query) readResearch(s, redraw, si.rank.query);
            redraw();
        } else if (key === 'watchQuery') {
            si.watchQuery = el.value;
        } else if (mode === 'play_data') {
            si[key] = key === 'bind' ? el.checked : el.value;
            if (si.preview) { si.preview = null; redraw(); }
        } else if (si[mode]) {
            si[mode][key] = el.value;
            si[mode].job = null;
            if (mode === 'rank' && key === 'query') {
                s.layer.querySelectorAll('[data-si-result],[data-si-key-insight]').forEach(node => { node.hidden = true; });
                clearTimeout(si.queryTimer);
                si.queryTimer = setTimeout(() => {
                    if (s.layer.isConnected && s.context.sourceSubView?.mode === 'rank') readResearch(s, redraw, si.rank.query);
                }, 280);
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

    async function act(s, action, redraw, sourceButton) {
        const si = state(s.context), mode = s.context.sourceSubView?.mode;
        if (action === 'refresh') { ensure(s, redraw, true); readResearch(s, redraw); redraw(); return; }
        if (action === 'file') { s.layer.querySelector('[data-lcw-csv]')?.click(); return; }
        if (si.busy) return;
        si.busy = true;
        if (action === 'watch') {
            si.watchError = '';
            const query = normalizedQuery(sourceButton.dataset.siQuery || si.watchQuery);
            try {
                if (!query) throw new Error('invalid_query');
                await request(s, 'watch', {query, enabled: sourceButton.dataset.siEnable !== 'false'});
                si.watchQuery = '';
                if (si.research) delete si.research[JSON.stringify([locale(si).country, locale(si).language, query])];
                readResearch(s, redraw);
                if (mode === 'rank' && si.rank?.query) readResearch(s, redraw, si.rank.query);
            } catch (error) {
                si.watchError = error.message;
            } finally {
                si.busy = false;
                redraw();
            }
            return;
        }
        redraw();
        const group = action === 'measure' ? si[mode] :
            ({preview: 'csvError', confirm: 'csvError'}[action] ? si : null);
        const errorKey = action === 'measure' ? 'error' : group ? 'csvError' : 'cloudError';
        const target = group || si;
        target[errorKey] = '';
        try {
            if (action === 'measure') {
                const {query, target} = group;
                const {country, language} = locale(si);
                const outcome = await request(s, 'measure', {method: mode, query, country, language,
                    mode: si.workspace.mode, target_package: target || null});
                if (group.query === query && group.target === target && locale(si).country === country &&
                        locale(si).language === language) group.job = outcome;
                ensure(s, redraw, true);
                if (mode === 'rank' && query) readResearch(s, redraw, query);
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
            if (action === 'measure') ensure(s, redraw, true);
        } finally {
            si.busy = false;
            redraw();
        }
    }

    function seed(s, query) {
        const si = state(s.context);
        si.rank ||= {query: ''};
        si.rank.query = query;
        si.rank.job = null;
    }

    window.LiveSearchIntelligence = {ensure, playData, measureView, setInput, setFile, act, seed, label,
        readResearch, researchState, marketControls, watchButton, state, locale, t, esc, note, button, stamp, waiting};
})();
