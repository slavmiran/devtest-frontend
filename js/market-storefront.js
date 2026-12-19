/* Unified Phase-2 storefront: state, sorting, 3-accordion filters & unified 3-tab sheet triggers. */
(function () {
    'use strict';
    var U = window.LiveMarketUI, data = null, root = null, frame = 0, searchTimer = 0;
    var view = {section:'all', search:'', content:'', country:'', reviews:'', instant:false, scenario:false, source:'', term:'', kd:'', league:'', tier:''};
    var author = {reliability:'', karma:'', contribution:'', activity:''};
    var projectId = '', phase = 'all', sortBy = '', dirtyLiveQuery = false, extrasOpen = false;
    var activeOfferRows = new Map(), selectedOffers = new Map(), uiRequests = new Set();
    var projectChoicesCache = new Map(), appDetailCache = new Map(), appDetailInflight = new Map();
    var pageSize = 15, visibleOffers = pageSize, guestLoading = false;
    var inactiveFilter = '', inactiveOpen = false, radarOpen = false, actor = '', searchOpen = false;
    var contributionKeys = ['bugs_count','ideas_count','play_reviews_count','five_screens_count','text_reports_count','video_reports_count'];

    function t(key, vars) { return window.t(key, vars || {}, window.lang || 'ru'); }
    function e(value) { return window.escapeHTML(String(value == null ? '' : value)); }
    function money(value) { return U.n(value, 0); }
    function array(name) { return Array.isArray(window[name]) ? window[name] : []; }
    function id(row) { return Number(row.app_id || row.id) || 0; }
    function publishedLive(item) { return String(item.phase || item.app_phase || '').toLowerCase() === 'live' || !!item.live_activated_at || !!item.live_bridge; }
    function owner(row) { return row.owner_public || {reliability_index:row.owner_reliability_index, karma:row.owner_karma, contribution_score:row.owner_contribution_score}; }
    function reputationOwner(row) { return Object.assign({user_id:row.owner_id, username:row.owner_username, full_name:row.owner_full_name, owner_bot_unreachable:row.owner_bot_unreachable === true || !!(row.owner_public && row.owner_public.bot_blocked)}, owner(row)); }
    function workspaceMode() { return view.section === 'contracts' ? 'contracts' : 'mutual'; }
    function contractMode() { return workspaceMode() === 'contracts'; }

    function activityModel(row) {
        var a = row.owner_activity, stamp = row.last_seen_at || row.last_owner_activity;
        if (!a && stamp) {
            var hours = Math.max(0, (Date.now() - Date.parse(stamp)) / 3600000);
            if (Number.isFinite(hours)) a = {status:hours < 5 ? 'online' : hours < 24 ? 'today' : hours < 48 ? 'yesterday' : 'away', hours_ago:hours};
        }
        if (!a || a.hours_ago == null) return {status:'unknown', hours_ago:99999, text:t('mkUnknownActivity')};
        var text = t(a.status === 'online' ? 'mkOnline' : a.status === 'yesterday' ? 'mkYesterday' : a.status === 'away' ? 'mkDaysAgo' : 'mkHoursShort', {
            n: Math.max(1, Math.floor(a.hours_ago / (a.status === 'away' ? 24 : 1)))
        });
        return {status:a.status, hours_ago:Number(a.hours_ago), text:text};
    }

    function activity(row) {
        var a = activityModel(row);
        return '<span class="mw-online is-' + e(a.status) + '"><i aria-hidden="true"></i><span>' + e(a.text) + '</span></span>';
    }

    function metadata(row) {
        var p = row.passport || {}, category = String(row.category || ''), knownType = ['APP', 'GAME'].includes(category.toUpperCase());
        var type = p.content_type || (knownType ? (category.toUpperCase() === 'GAME' ? 'game' : 'app') : '');
        return [type ? t(type === 'game' ? 'mkGames' : 'mkApps') : '', p.category || (!knownType ? category : ''), p.subcategory || row.subcategory, p.app_size_text || row.app_size_text]
            .filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' · ');
    }

    function offers(row) {
        if (row.offers) return row.offers;
        return [{
            source:'link', duration_days:14, offer_type:row._kind === 'bounty' ? 'contract' : 'exchange',
            instant_install:row.can_join_directly === true || row.auto_accept_available === true,
            reviews_available:!!row.request_reviews, review_mode:row.request_reviews ? 'voluntary' : 'off',
            scenario_enabled:!!row.instructions, reward_bust:row.bounty_per_tester
        }];
    }

    function reviewMatches(o, targetView) {
        var rule = (targetView || view).reviews, mode = o.review_mode || 'off';
        if (!rule) return true;
        if (rule === 'available') return !!o.reviews_available;
        if (rule === 'not_required') return mode !== 'required';
        if (rule === 'required') return mode === 'required' && !!o.reviews_available;
        return true;
    }

    function available(row) {
        if (row.own || row.is_own_project) return false;
        if (row.showcase_read_only || row.blocked_by_me || row.blocked_by_owner || row.has_access_issue) return false;
        if (!row.offers && typeof window.getStoredAndroidMajorVersion === 'function' && Number(row.min_android_version) > getStoredAndroidMajorVersion()) return false;
        if (!row.offers && typeof window.getMutualFeedJoinUnavailableLabel === 'function' && row._kind !== 'guest' && getMutualFeedJoinUnavailableLabel(row)) return false;
        return row.offers ? row.offers.some(function (o) { return o.available !== false && (o.ready || o.request_queue || o.instant_install); }) : !row.is_own_project;
    }

    function visible(row, skipOfferFilters, customView, customAuthor) {
        var v = customView || view, au = customAuthor || author, p = row.passport || {};
        var text = [row.name, p.title, p.category, p.subcategory].join(' ').toLocaleLowerCase();
        var tierVal = row.scoring && row.scoring.tier != null ? Number(row.scoring.tier) : null;
        if (v.tier && row._kind === 'live' && tierVal !== Number(v.tier)) return false;
        if (v.league && row._kind === 'live') {
            if (v.league === 'leaders' && !(tierVal >= 1 && tierVal <= 2)) return false;
            if (v.league === 'flow' && tierVal !== 3) return false;
            if (v.league === 'start' && !(tierVal >= 4)) return false;
        }
        if (v.search && !text.includes(v.search.toLocaleLowerCase())) return false;
        var content = p.content_type || ((row.category || '').toUpperCase() === 'GAME' ? 'game' : (row.category || '').toUpperCase() === 'APP' ? 'app' : '');
        if (v.content && content !== v.content) return false;
        if (!skipOfferFilters) {
            if (v.country && !offers(row).some(function (o) { return !o.country || o.country === v.country; })) return false;
            if (v.reviews && !offers(row).some(function (o) { return reviewMatches(o, v); })) return false;
            if (v.instant && !offers(row).some(function (o) { return o.instant_install; })) return false;
            if (v.scenario && !offers(row).some(function (o) { return o.scenario_enabled; }) && !row.instructions) return false;
            if (v.source && !offers(row).some(function (o) { return (o.allowed_sources || [o.source]).includes(v.source); })) return false;
            if (v.term && !offers(row).some(function (o) { var min = o.min_days || o.duration_days, max = o.max_days || o.duration_days; return v.term === '28+' ? max >= 28 : min <= Number(v.term) && max >= Number(v.term); })) return false;
            if (v.kd && !offers(row).some(function (o) { var kmin = Number(o.control_day_min || o.control_day_count || 3), kmax = Number(o.control_day_max || kmin); return v.kd === 'light' ? kmin <= 2 : kmax >= 3 && kmin <= 5; })) return false;
        }
        var person = owner(row), status = row.owner_activity && row.owner_activity.status, seenAt = row.last_seen_at || row.last_owner_activity;
        if (!status && seenAt) {
            var hours = (Date.now() - Date.parse(seenAt)) / 3600000;
            if (Number.isFinite(hours)) status = hours < 5 ? 'online' : hours < 24 ? 'today' : hours < 48 ? 'yesterday' : 'away';
        }
        if (au.reliability && !(Number(person.reliability_index) >= Number(au.reliability))) return false;
        if (au.karma && !(Number(person.karma) >= Number(au.karma))) return false;
        if (au.contribution && !(Number(person.contribution_score) >= Number(au.contribution))) return false;
        if (au.activity === 'online' && status !== 'online') return false;
        if (au.activity === 'day' && status !== 'online' && status !== 'today') return false;
        return true;
    }

    function allRows(customView, customAuthor) {
        var rows = [], seen = new Set();
        function add(values, kind) {
            (values || []).forEach(function (item) {
                var rowKind = kind;
                if (rowKind !== 'guest' && rowKind !== 'live' && publishedLive(item)) rowKind = 'live';
                var ident = rowKind === 'guest' ? String(item.id || item.package_name || '') : id(item);
                var key = (rowKind === 'guest' ? 'guest:' : 'app:') + ident;
                if (!ident) return;
                var row = Object.assign({}, item, {_kind:rowKind, _key:key});
                if (seen.has(key)) {
                    var prior = rows.find(function (x) { return x._key === key; });
                    if (kind === 'live' && Array.isArray(item.offers)) {
                        var byCampaign = new Map((prior.offers || []).map(function (offer) { return [offer.campaign_id + '|' + offer.offer_type, offer]; }));
                        item.offers.forEach(function (offer) {
                            var routeKey = offer.campaign_id + '|' + offer.offer_type;
                            byCampaign.set(routeKey, Object.assign({}, byCampaign.get(routeKey), offer));
                        });
                        prior.offers = Array.from(byCampaign.values());
                    }
                    if (rowKind === 'bounty') { prior._contract = item; prior._hasContract = true; }
                    if (rowKind === 'returns') prior._return = true;
                    if ((kind === 'mutual-seeking' || kind === 'mutual-prelaunch') && prior && prior._kind === 'bounty') prior._mutual = Object.assign({}, item, {_kind:kind});
                    return;
                }
                seen.add(key);
                if (rowKind === 'bounty') row._hasContract = true;
                if (rowKind === 'returns') row._return = true;
                rows.push(row);
            });
        }
        add(data ? data.queue : [], 'live');
        add(data ? data.ranking : [], 'live');
        add(data ? data.inactivePreviews : [], 'live');
        var clean = typeof window._showcaseAvailableFeedItems === 'function' ? window._showcaseAvailableFeedItems : function (x) { return x || []; };
        add(clean(array('mutualSeeking')), 'mutual-seeking');
        add(clean(array('bountyContracts')), 'bounty');
        add(clean(array('mutualPrelaunch')), 'mutual-prelaunch');
        add(clean(array('mutualReturns')), 'returns');
        add(array('guestProjects'), 'guest');
        add(array('mutualIsolated'), 'isolated');
        return rows.filter(function (row) { return visible(row, !['guest', 'isolated', 'returns', 'mutual-prelaunch'].includes(row._kind), customView, customAuthor); });
    }

    function dormant(row) {
        var a = row.owner_activity;
        if (a && a.hours_ago != null) return a.hours_ago >= 168;
        var stamp = Date.parse(row.last_seen_at || row.last_owner_activity);
        return Number.isFinite(stamp) && Date.now() - stamp >= 7 * 86400000;
    }

    function myProjects() {
        var radarFocusId = Number((data && !data.radarAll && (data.radarId || (data.radar && data.radar[0] && data.radar[0].app_id))) || 0);
        var live = (data && data.radar || []).map(function (p) {
            var own = array('myProjects').find(function (x) { return Number(x.id || x.app_id) === Number(p.app_id); }) || {};
            var tier = p.scoring && p.scoring.tier;
            return {
                id:p.app_id, name:p.name, phase:'live', icon:p.icon_url,
                score:p.scoring && p.scoring.market_score, tier:tier, rank:p.rank,
                takesClosed:own.takes_closed !== false,
                pro_available:p.pro_available === true,
                pro_reason:p.pro_reason || (p.pro_available ? 'tier3_plus' : 'tier_below_3'),
                isPriority:Number(p.app_id) === radarFocusId
            };
        });
        var closed = ((data && data.sandbox || {}).own_projects || []).filter(function (p) {
            return !live.some(function (item) { return Number(item.id) === Number(p.app_id); });
        }).map(function (p) { return {id:p.app_id, name:p.name, phase:'testing', day:p.day, team:p.team, pro_available:false, pro_reason:'phase1_closed', isPriority:false}; });
        return live.concat(closed);
    }

    function projectOptions() {
        var result = new Map(myProjects().map(function (p) { return [Number(p.id), p]; }));
        array('myProjects').forEach(function (p) {
            var key = id(p);
            if (!key || p.blocked_at || !['active', 'completed', 'pending_completion'].includes(p.status)) return;
            var item = result.get(key);
            if (item) { item.icon = item.icon || p.icon_url || p.icon; return; }
            result.set(key, {
                id:key, name:p.name, icon:p.icon_url || p.icon, phase:p.phase || 'testing',
                takesClosed:p.takes_closed !== false, pro_available:false,
                pro_reason:(p.phase === 'live' ? 'tier_below_3' : 'phase1_closed'), isPriority:false
            });
        });
        (data && data.radar || []).forEach(function (p) { var own = result.get(id(p)); if (own) own.offers = p.offers || []; });
        return Array.from(result.values());
    }

    function matchScope() {
        var items = projectOptions();
        return projectId ? items.filter(function (p) { return String(p.id) === projectId; }) : items;
    }

    function recruitmentProjects() {
        var loaded = new Set(array('myProjects').map(id));
        return projectOptions().filter(function (p) { return loaded.has(Number(p.id)); });
    }

    function offerRows(row, mode) {
        if (row._kind === 'live') return row.offers || [];
        var legacy = mode === 'contracts' ? row._contract || (row._kind === 'bounty' ? row : null) : row._mutual || (row._kind !== 'bounty' ? row : null);
        if (!legacy) return [];
        return [{
            offer_type:mode === 'contracts' ? 'contract' : 'mutual', source:'link', duration_days:14, control_day_count:5,
            ready:available(legacy), instant_install:legacy.auto_accept_available === true || legacy.can_join_directly === true,
            reward_bust:legacy.bounty_per_tester, review_mode:legacy.request_reviews ? 'voluntary' : 'off',
            reviews_available:!!legacy.request_reviews, scenario_enabled:!!legacy.instructions
        }];
    }

    function candidateScore(row) {
        var o = owner(row), rel = Number(o.reliability_index) || 0, karma = Number(o.karma) || 0, act = row.owner_activity || {}, hours = act.hours_ago, stamp = Date.parse(row.last_seen_at || row.last_owner_activity);
        if (hours == null && Number.isFinite(stamp)) hours = Math.max(0, (Date.now() - stamp) / 3600000);
        if (row._kind === 'live' || publishedLive(row)) {
            var th = row.scoring && row.scoring.thermal || {}, temp = th.T_t == null ? 50 : Number(th.T_t), def = Math.max(0, (Number(th.L_floor) || 0) - (Number(th.C_t) || 0));
            return (temp < 25 ? 140 : temp <= 75 ? 60 : -40) + def * 18 + (act.status === 'online' || hours < 5 ? 35 : hours <= 24 ? 10 : -40) + rel * 0.5 + karma * 0.2 + (Number(row.scoring && row.scoring.market_score) || 0) * 0.05;
        }
        var count = Number(row.mutual_testers_count != null ? row.mutual_testers_count : row.mutual_count || row.current_testers || 0), created = Date.parse(row.created_at || row.published_at || row.added_at);
        return (count < 12 ? 100 : -50) + rel * 0.5 + karma + (Number.isFinite(created) && Date.now() - created < 3 * 3600000 ? 30 : 0) + (hours != null && hours > 24 ? -100 : 0);
    }

    function effectiveSort(mode) {
        var cur = sortBy;
        if (!cur) return mode === 'contracts' ? 'reward' : 'pace';
        if (mode !== 'contracts' && cur === 'reward') return 'pace';
        return cur;
    }

    function sortRows(list, modelsMap, mode, scope) {
        var W = window.MarketWorkspace, key = effectiveSort(mode);
        function level(row) {
            var model = modelsMap.get(row._key), o = model.offer;
            if (o.available === false || !available(row)) return 0;
            if (mode === 'mutual' && row._kind === 'live' && !model.pair) return 1;
            if (projectId && mode === 'mutual' && row._kind !== 'live' && scope[0] && scope[0].phase === 'live' && !scope[0].takesClosed) return 1;
            return o.instant_install || o.ready ? 3 : 2;
        }
        if (key === 'pace') return W.interleave(list, candidateScore, level);
        function rewardMetric(row) {
            var o = modelsMap.get(row._key)?.offer || {};
            var r = Number(o.reward_max || o.reward_min || o.reward_bust || row.bounty_per_tester || 0);
            if (row._kind !== 'live' && typeof window.getContractPossibleTotalReward === 'function') r = Number(window.getContractPossibleTotalReward(r)?.total || r);
            return r;
        }
        if (key === 'reward') return W.interleave(list, rewardMetric, level);
        return list.slice().sort(function (a, b) {
            var diff = 0;
            if (key === 'reliability') {
                diff = (Number(owner(b).reliability_index) || 0) - (Number(owner(a).reliability_index) || 0);
            } else if (key === 'duration') {
                var da = Number(modelsMap.get(a._key)?.days || 14), db = Number(modelsMap.get(b._key)?.days || 14);
                diff = da - db;
            } else if (key === 'activity') {
                diff = activityModel(a).hours_ago - activityModel(b).hours_ago;
            }
            return diff || level(b) - level(a) || candidateScore(b) - candidateScore(a) || id(a) - id(b);
        });
    }

    function filterRowsForMode(mode, scope, customView, customAuthor) {
        var W = window.MarketWorkspace, combined = allRows(customView, customAuthor);
        var previewIds = new Set((data && data.inactivePreviews || []).map(id));
        var list = [], others = [], inactive = [], models = new Map();
        combined.forEach(function (row) {
            if (row._kind === 'guest') return;
            if (dormant(row) || previewIds.has(id(row))) { if (dormant(row)) inactive.push(row); return; }
            if (row.own || row.is_own_project) return;
            if (phase === 'live' && row._kind !== 'live' || phase === 'closed' && row._kind === 'live') return;
            if (['returns', 'mutual-prelaunch', 'isolated'].includes(row._kind)) { others.push(row); return; }
            var model = W.recommendation(row, offerRows(row, mode), {view:customView || view, mode:mode, projects:scope, projectSelected:!!projectId});
            if (!model) return;
            models.set(row._key, model);
            list.push(row);
        });
        return {list:list, others:others, inactive:inactive, models:models};
    }

    function menus() {
        return {
            content:[['', 'mkAllContent'], ['app', 'mkApps'], ['game', 'mkGames']],
            source:[['', 'mkAllSources'], ['link', 'mkSourceChip_link'], ['keywords', 'mkSourceChip_keywords'], ['web', 'mkSourceChip_web']],
            tier:[['', 'mkAllLeagues'], [1, 'mkT1'], [2, 'mkT2'], [3, 'mkT3'], [4, 'mkT4'], [5, 'mkT5']],
            league_tier:[['', 'mkAll'], ['league:leaders', 'mwLeagueLeadersOpt'], ['league:flow', 'mwLeagueFlowOpt'], ['league:start', 'mwLeagueStartOpt']],
            term:[['', 'mkAnyTerm'], [7, 'mkTermChip_7'], [14, 'mkTermChip_14'], [21, 'mkTermChip_21'], ['28+', 'mkTermChip_28']],
            kd:[['', 'mkKdAny'], ['light', 'mkKdLight'], ['standard', 'mkKdStandard']],
            activity:[['', 'mkAll'], ['online', 'mkOnlineNow'], ['day', 'mkSeenDay']],
            reviews:[['', 'mkRevAll'], ['available', 'mkRevAvailable'], ['not_required', 'mkRevNotRequired'], ['required', 'mkRevRequired']]
        };
    }

    function controls(mutualCount, contractCount) {
        var W = window.MarketWorkspace, projects = projectOptions(), mutual = workspaceMode() === 'mutual';
        var count = [view.source, view.term, view.kd, view.scenario, view.reviews, view.instant, view.country, view.tier || view.league, view.content, author.reliability, author.karma, author.contribution, author.activity].filter(Boolean).length;
        var menuOptions = menus();
        var leagueVal = view.tier ? 'T' + view.tier : (view.league ? t({leaders:'mwLeagueLeadersOpt', flow:'mwLeagueFlowOpt', start:'mwLeagueStartOpt'}[view.league] || 'mkAll') : '');
        var labels = [
            ['search', view.search ? '"' + view.search + '"' : ''],
            ['source', view.source], ['term', view.term], ['kd', view.kd], ['country', view.country],
            ['reviews', view.reviews], ['league_tier', leagueVal],
            ['content', view.content], ['instant', view.instant ? 'mwAuto' : ''], ['scenario', view.scenario ? 'mwScenario' : ''],
            ['author:reliability', author.reliability ? author.reliability + '%' : ''],
            ['author:karma', author.karma ? author.karma + '+' : ''],
            ['author:contribution', author.contribution ? author.contribution + '+' : ''],
            ['author:activity', author.activity === 'online' ? 'mkOnlineNow' : author.activity === 'day' ? 'mkSeenDay' : '']
        ];
        var active = labels.filter(function (item) { return item[1]; }).map(function (item) {
            var key = item[0], value = item[1], option = (menuOptions[key] || []).find(function (row) { return String(row[0]) === String(value); });
            var text = option ? t(option[1]) : (key === 'instant' || key === 'scenario' || key === 'author:activity') ? t(value) : value;
            return '<button type="button" class="meta-chip" data-mk-clear="' + e(key) + '">' + e(text) + ' ×</button>';
        }).join('');
        function group(items, key, current, attr) {
            return '<div class="mw-segment ' + key + '" role="group" aria-label="' + e(t(key === 'mw-mode' ? 'mwOfferType' : 'mwPhase')) + '">' + items.map(function (item) {
                var cntHtml = item[2] != null && !(data && data.loading && !data.offset) ? '<span class="mw-seg-count">' + money(item[2]) + '</span>' : '';
                var icoHtml = item[3] ? W.icon(item[3], 14) : '';
                return '<button type="button" ' + attr + '="' + item[0] + '" aria-pressed="' + (current === item[0]) + '">' + icoHtml + '<span>' + e(t(item[1])) + '</span>' + cntHtml + '</button>';
            }).join('') + '</div>';
        }
        var current = projects.find(function (p) { return String(p.id) === projectId; });
        var avatar = current && /^https:\/\//i.test(current.icon || '') ? '<img src="' + e(current.icon) + '" alt="" referrerpolicy="no-referrer">' : W.icon(current ? 'app' : 'projects', 14);
        var project = mutual && projects.length ? '<label class="mw-project-pill" title="' + e((current && current.name) || t('mkAllMine')) + '"><span class="mw-project-pill-avatar mw-project-icon">' + avatar + '</span><span class="mw-project-pill-name">' + e((current && current.name) || t('mkAllMine')) + '</span>' + W.icon('chevronDown', 14) + '<select data-mw-project-context aria-label="' + e(t('mwForProject') + ' · ' + ((current && current.name) || t('mkAllMine'))) + '"><option value="">' + e(t('mkAllMine')) + '</option>' + projects.map(function (p) { return '<option value="' + e(p.id) + '"' + (String(p.id) === projectId ? ' selected' : '') + '>' + e(p.name) + '</option>'; }).join('') + '</select></label>' : '';
        var recruit = '<button type="button" data-mw-recruit aria-haspopup="dialog"><span>' + W.icon('usersPlus', 15) + '<span>' + e(t('mwRecruitTools')) + '</span></span>' + W.icon('chevronDown', 14) + '</button>';
        var filterBtn = '<button type="button" data-mk-author' + (count ? ' class="has-filters"' : '') + '>' + W.icon('tune', 15) + '<span>' + e(t('mwFilters')) + '</span>' + (count ? '<span class="mw-filter-badge">' + count + '</span>' : '') + '</button>';
        return '<header class="mw-market-title"><h1>' + e(t('navMarket')) + '</h1>' + project + '</header>' +
            group([['mutual', 'mwMutual', mutualCount], ['contracts', 'mwContractsMode', contractCount, 'dollar']], 'mw-mode', workspaceMode(), 'data-mw-mode') +
            group([['all', 'mkAll'], ['closed', 'mwClosedShort'], ['live', 'mwPublished']], 'mw-phase', phase, 'data-mw-phase') +
            '<div class="mw-tools"><div class="mw-tool-row">' + recruit +
            '<button type="button" data-mk-search-toggle aria-expanded="' + searchOpen + '" aria-label="' + e(t('mkSearch')) + '">' + W.icon('search', 16) + '</button>' +
            filterBtn +
            (count || view.search ? '<button type="button" data-mk-clear-all aria-label="' + e(t('mkReset')) + '">' + W.icon('close', 15) + '</button>' : '') + '</div>' +
            (searchOpen ? '<div class="mw-search-box"><input class="gtw-input" type="search" maxlength="100" data-mk-search value="' + e(view.search) + '" placeholder="' + e(t('mkSearch')) + '" aria-label="' + e(t('mkSearch')) + '">' +
                (view.search ? '<button type="button" class="mw-search-clear" data-mk-clear="search" aria-label="' + e(t('mkReset')) + '">' + W.icon('close', 14) + '</button>' : '') + '</div>' : '') + '</div>' +
            (active ? '<div class="mw-active-filters" aria-label="' + e(t('mwFilters')) + '">' + active + '</div>' : '');
    }

    function inactiveShelf(rows) {
        if (!rows.length && !((data && data.inactiveTotal) || 0)) return '';
        var selected = rows.filter(function (r) {
            var tier = r.scoring && r.scoring.tier;
            return !inactiveFilter ||
                inactiveFilter === 'instant' && offers(r).some(function (o) { return o.instant_install; }) ||
                inactiveFilter === 'high' && tier <= 3 ||
                inactiveFilter === 'low' && tier >= 4 ||
                inactiveFilter === 'sandbox' && r._kind !== 'live';
        });
        var W = window.MarketWorkspace;
        return '<details class="mk-inactive" data-mk-shelf="inactive"' + (inactiveOpen ? ' open' : '') + '>' +
            '<summary><span>' + W.icon('clock', 15) + '<span>' + e(t('mkInactive', {n:Math.max(rows.length, (data && data.inactiveTotal) || 0)})) + '</span></span>' + W.icon('chevronDown', 15) + '</summary>' +
            '<div class="mk-leagues">' + [['', 'mkAll'], ['instant', 'mkInstant'], ['high', 'mkHighTiers'], ['low', 'mkLowTiers'], ['sandbox', 'mkSandboxChip']].map(function (v) {
                return '<button type="button" data-mk-inactive="' + v[0] + '" aria-pressed="' + (inactiveFilter === v[0]) + '">' + e(t(v[1])) + '</button>';
            }).join('') + '</div>' +
            '<div class="mw-inactive-list">' + selected.map(function (r) { return W.compactCard(r, {owner:reputationOwner(r)}); }).join('') + '</div>' +
            (((data && data.inactiveOffset) || 12) < ((data && data.inactiveTotal) || 0) ? '<button type="button" class="lm-action" data-mk-inactive-more>' + e(t('lmMore')) + '</button>' : '') +
            '</details>';
    }

    function sortOptionLabel(mode) {
        var key = effectiveSort(mode);
        return t({pace:'mwSortPace', reliability:'mwSortReliability', duration:'mwSortDuration', reward:'mwSortReward', activity:'mwSortActivity'}[key] || 'mwSortPace');
    }

    function paintWorkspace(host) {
        var W = window.MarketWorkspace, mode = workspaceMode(), scope = matchScope();
        var primary = filterRowsForMode(mode, scope);
        var altMode = mode === 'contracts' ? 'mutual' : 'contracts';
        var altCount = filterRowsForMode(altMode, scope).list.length;
        var mutualCount = mode === 'mutual' ? primary.list.length : altCount;
        var contractCount = mode === 'contracts' ? primary.list.length : altCount;
        activeOfferRows = new Map();
        selectedOffers = primary.models;
        primary.list.forEach(function (row) { activeOfferRows.set(row._key, row); });
        primary.others.forEach(function (row) { activeOfferRows.set(row._key, row); });
        primary.inactive.forEach(function (row) { activeOfferRows.set(row._key, row); });

        var ordered = sortRows(primary.list, primary.models, mode, scope);
        if (data && data.loading && !data.offset && !data.refreshingCached) ordered = [];
        var special = ['guests', 'returns', 'isolated', 'prelaunch'].includes(view.section) ? view.section : '';
        var title = t(mode === 'contracts' ? 'mwContractsHeading' : 'mwMutualHeading');
        var noOwn = !scope.length && mode === 'mutual' && !(data && data.loading)
            ? '<div class="mw-note">' + e(t('lmNoProject')) + ' <button type="button" class="lm-action" data-mw-new-project>' + e(t('mwCreateProject')) + '</button> <button type="button" class="lm-action" data-mw-mode="contracts">' + e(t('mkContracts')) + '</button></div>'
            : '';
        var intro = phase === 'live' && !publishedIntroSeen()
            ? '<div class="mw-note">' + e(t('mwLiveIntro')) + ' <button type="button" class="lm-action" data-mw-intro>' + e(t('mwGotIt')) + '</button></div>'
            : '';
        var body = ordered.slice(0, visibleOffers).map(function (row) {
            return W.appCard(row, selectedOffers.get(row._key), {mode:mode, owner:reputationOwner(row), projects:scope, available:available(row)});
        }).join('');
        var skeleton = '<div class="mw-loading-cards" aria-hidden="true">' + [1, 2, 3].map(function () {
            return '<div class="mw-loading-card"><div class="mw-loading-head"><i></i><div><b></b><b></b></div></div><div class="mw-loading-tags"><b></b><b></b><b></b></div><div class="mw-loading-actions"><b></b><b></b></div></div>';
        }).join('') + '</div>';
        var activeTests = document.getElementById('showcase-active-tests');
        var guestPanel = '<button type="button" class="mw-extra-btn" data-mw-load-guests aria-haspopup="dialog"><span>' + W.icon('app', 15) + '<span>' + e(t('mkGuestsChip')) + '</span></span>' + W.icon('chevronRight', 15) + '</button>';
        var guideBtn = '<button type="button" class="mw-extra-btn" data-mk-guide><span>' + W.icon('info', 15) + '<span>' + e(t('mkGuideBtn')) + '</span></span>' + W.icon('chevronRight', 15) + '</button>';
        var extras = '<details class="mw-secondary"' + (special || extrasOpen ? ' open' : '') + '><summary><span>' + e(t('mwExtras')) + '</span>' + W.icon('chevronDown', 15) + '</summary><div class="mw-extra-items"><div data-mw-active-tests></div>' +
            guestPanel + primary.others.map(function (p) { return W.compactCard(p, {owner:reputationOwner(p)}); }).join('') +
            inactiveShelf(primary.inactive) + guideBtn + '</div></details>';
        var total = (data && data.totals) || {}, more = ordered.length > visibleOffers || (Math.max(total.queue || 0, total.ranking || 0) > (data && data.offset || 0) && phase !== 'closed');
        activeTests?.remove();
        host.innerHTML = controls(mutualCount, contractCount) + noOwn + intro + (mode === 'contracts' ? '<p class="mw-contract-intro">' + e(t('mwContractsIntro')) + '</p>' : '') +
            '<section class="mw-offer-list"><header><div class="mw-feed-title"><h2>' + e(title) + '</h2><span class="mw-feed-count" aria-live="polite">' + ((data && data.loading && !data.offset) ? '' : ordered.length) + '</span></div>' +
            '<button type="button" class="mw-sort-btn" data-mw-sort aria-haspopup="dialog">' + W.icon('sort', 14) + '<span>' + e(sortOptionLabel(mode)) + '</span></button></header>' +
            ((data && data.loading ? '<p role="status" class="mk-sync">' + e(t('mkSyncing')) + '</p>' : '') +
            (body ? (data && data.refreshingCached ? '<div class="mw-cached-results" inert aria-busy="true">' + body + '</div>' : body) : (data && data.loading ? skeleton : '<p class="mk-empty">' + e(t('mkNoResults')) + '</p>'))) + '</section>' +
            (data && data.error ? '<p role="alert" class="lm-error">' + e(t(data.routeMissing ? 'mwPhaseApiMissing' : 'lmError')) + '</p>' : '') +
            (more ? '<button type="button" class="lm-action" data-mw-more' + (data.loading ? ' disabled' : '') + '>' + e(t('mwMoreOffers')) + '</button>' : '') + extras;
        if (activeTests) host.querySelector('[data-mw-active-tests]').appendChild(activeTests);
        host.querySelector('.mw-secondary').addEventListener('toggle', function (event) {
            if (event.currentTarget.isConnected) extrasOpen = event.currentTarget.open;
        });
        host.classList.add('mw-enabled');
        W.loadSprint(paint);
    }

    var introDismissed = false;
    function introKey() { return 'mw-live-intro:' + String(window.userId || ''); }
    function publishedIntroSeen() { try { return introDismissed || localStorage.getItem(introKey()) === '1'; } catch (_) { return introDismissed; } }

    /* ---- Shared Unified 3-Tab Sheet Builders ---- */
    async function fetchAppDetail(appId, onDone) {
        if (!appId) return;
        var cached = appDetailCache.get(appId);
        if (cached && Date.now() - cached.at < 300000) return cached.data;
        if (appDetailInflight.has(appId)) return appDetailInflight.get(appId);
        var req = U.api('/live-market/apps/' + Number(appId)).then(function (res) {
            var appData = res && (res.result || res.app);
            if (appData) {
                appDetailCache.set(appId, {at:Date.now(), data:appData});
                if (typeof onDone === 'function') onDone(appData);
                return appData;
            }
            return null;
        }).catch(function () { return null; }).finally(function () { appDetailInflight.delete(appId); });
        appDetailInflight.set(appId, req);
        return req;
    }

    function renderUnifiedHeader(info) {
        var W = window.MarketWorkspace;
        var iconUrl = info.icon || info.icon_url || (info.passport && info.passport.icon_url);
        var tier = info.tier || (info.scoring && info.scoring.tier);
        var live = !!info.live || !!tier || String(info.phase || '').toLowerCase() === 'live';
        var sub = tier ? 'Tier ' + tier + ' · Live' : (live ? 'Live' : t('mwClosedTestShort'));
        return '<div class="mw-sheet-head-app">' +
            (/^https:\/\//i.test(iconUrl || '') ? '<img src="' + e(iconUrl) + '" alt="" referrerpolicy="no-referrer">' : '<span class="mw-sheet-head-fallback">' + W.icon('app', 19) + '</span>') +
            '<div class="mw-sheet-head-copy"><strong class="notranslate">' + e(info.name || t('lmProject')) + '</strong>' +
            (sub ? '<small>' + e(sub) + '</small>' : '') + '</div></div>';
    }

    function renderUnifiedTabs(activeTab) {
        var tabs = [['terms', 'mwTabTerms'], ['overview', 'mwTabOverview'], ['owner', 'mwTabOwner']];
        return '<div class="mw-sheet-tabs" role="tablist">' + tabs.map(function (item) {
            return '<button type="button" role="tab" data-mw-sheet-tab="' + item[0] + '" aria-selected="' + (activeTab === item[0]) + '">' + e(t(item[1])) + '</button>';
        }).join('') + '</div>';
    }

    function renderOverviewTab(info, onHydrate) {
        var W = window.MarketWorkspace, appId = Number(info.app_id || info.id || 0);
        var cached = appId ? appDetailCache.get(appId)?.data : null;
        var p = Object.assign({}, info.passport || {}, cached && cached.passport ? cached.passport : {});
        var shots = (p.screenshots_preview && p.screenshots_preview.length ? p.screenshots_preview : (cached && cached.screenshots) || [])
            .filter(function (src) { return /^https:\/\//i.test(src); });
        var fullDesc = (cached && cached.description) || p.description || '';
        var pkg = info.package_name || (cached && cached.package_name) || '';
        var playUrl = pkg ? 'https://play.google.com/store/apps/details?id=' + encodeURIComponent(pkg) : '';
        var ratingText = p.rating != null ? U.n(p.rating) + ' ★' : '—';
        var gpSub = p.ratings ? 'Google Play · ' + W.ratingCountLabel(p.ratings) : 'Google Play';
        var imp = (cached && (cached.impressions || cached.scoring?.impressions)) || info.impressions || info.row?.scoring?.impressions || {};
        var impRated = Number(imp.rated || 0);
        var hubVal = impRated > 0 && imp.rating != null ? U.n(imp.rating) + ' ★' : '—';
        var hubSub = impRated > 0 ? 'DevTestHub · ' + W.ratingCountLabel(impRated) : 'DevTestHub · ' + t('mwImpressionsEmpty');
        var minAndroid = Number((cached && cached.min_android_version) || info.min_android_version || info.row?.min_android_version || 0);
        var metaParts = [p.category || info.category, p.subcategory || info.row?.subcategory, p.app_size_text || info.row?.app_size_text, minAndroid > 0 ? t('mwOverviewAndroid', {n: minAndroid}) : '']
            .filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; });
        var metaBar = metaParts.length ? '<div class="mwx-meta-pills">' + metaParts.map(function (v) { return '<span>' + e(v) + '</span>'; }).join('') + '</div>' : '';
        var criteria = Array.isArray(imp.criteria) && imp.criteria.length === 3 ? imp.criteria : null;
        var criteriaHtml = criteria ? '<div class="mwx-criteria-grid">' +
            [['mwCriteriaUsability', criteria[0]], ['mwCriteriaStability', criteria[1]], ['mwCriteriaUsefulness', criteria[2]]].map(function (row) {
                return '<div><small>' + e(t(row[0])) + '</small><b>' + e(U.n(row[1])) + '</b></div>';
            }).join('') + '</div>' : '';
        var reviews = Array.isArray(cached && cached.public_reviews) ? cached.public_reviews : [];
        var reviewsHtml = reviews.length ? '<details class="mwx-reviews-acc"><summary><span>' + e(t('mwSharedReviewsTitle', {n: reviews.length})) + '</span>' + W.icon('chevronDown', 14) + '</summary>' +
            '<div class="mwx-reviews-list">' + reviews.map(function (rv) {
                var avg = Array.isArray(rv.scores) && rv.scores.length ? U.n((Number(rv.scores[0]) + Number(rv.scores[1]) + Number(rv.scores[2])) / 3) : null;
                return '<article class="mwx-review-item">' + (avg ? '<small>' + e(avg + ' ★') + '</small>' : '') + '<p>' + e(rv.text) + '</p></article>';
            }).join('') + '</div></details>' : '';
        var descText = String(fullDesc || p.summary || '').trim();
        var summaryHtml = p.summary && p.summary !== descText ? '<p class="mwx-blurb">' + e(p.summary) + '</p>' : '';
        var openDesc = !(p.summary && p.summary !== descText && descText.length > 260);
        var descHtml = descText ? '<details class="mwx-desc"' + (openDesc ? ' open' : '') + '><summary><span>' + e(t(p.summary && p.summary !== descText ? 'mwHideDescription' : 'mkDescription')) + '</span>' + W.icon('chevronDown', 14) + '</summary><p>' + e(descText) + '</p></details>' : '';
        var galleryHtml = shots.length ? '<div class="mwx-gallery">' + shots.map(function (src, index) {
            return '<button type="button" class="mk-shot" data-mk-shot="' + index + '" data-mk-src="' + e(src) + '"><img src="' + e(src) + '" alt="' + e(t('mkStoreScreenshot')) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer"></button>';
        }).join('') + '</div>' : '';
        var myHistory = cached && cached.my_history;
        var historyHtml = myHistory && Number(myHistory.runs_count) > 0
            ? '<div class="mwx-history-note">' + W.icon('clock', 14) + '<span>' + e(t('mwMyAppHistoryTitle')) + ': ' + e(t('mwMyAppHistoryRow', {runs: myHistory.runs_count, days: myHistory.days_completed || 0})) + '</span></div>'
            : '';
        var tgChatUrl = cached && /^https:\/\/t\.me\//i.test(cached.public_telegram_url || '') ? cached.public_telegram_url : '';
        var tgChatHtml = tgChatUrl ? '<a class="mwx-play is-tg" href="' + e(tgChatUrl) + '" target="_blank" rel="noopener noreferrer">' + W.icon('send', 14) + '<span>' + e(t('mwTelegramChatBtn')) + '</span></a>' : '';
        var linkHtml = playUrl ? '<a class="mwx-play" href="' + e(playUrl) + '" target="_blank" rel="noopener noreferrer">' + W.icon('externalLink', 15) + '<span>' + e(t('mkOpenPlay')) + '</span></a>' : '';
        if (appId && !cached && !appDetailInflight.has(appId)) fetchAppDetail(appId, onHydrate);
        return metaBar +
            '<div class="mwx-store"><span><b>' + e(ratingText) + '</b><small>' + e(gpSub) + '</small></span>' +
            '<span><b>' + e(hubVal) + '</b><small>' + e(hubSub) + '</small></span></div>' +
            criteriaHtml + summaryHtml + galleryHtml + descHtml + reviewsHtml + historyHtml +
            '<div class="mwx-overview-links">' + linkHtml + tgChatHtml + '</div>';
    }

    function collabCount(ownerId) {
        var oid = Number(ownerId || 0);
        if (!oid) return 0;
        var count = 0;
        array('myTests').forEach(function (item) { if (Number(item.owner_id || item.app_owner_id || 0) === oid) count++; });
        array('liveExchanges').forEach(function (ex) {
            if (Number(ex.owner_id) === oid || Number(ex.proposer_id) === oid || Number(ex.partner?.user_id) === oid) count++;
        });
        return count;
    }

    function renderOwnerTab(ownerInfo, rowInfo) {
        var W = window.MarketWorkspace, o = ownerInfo || {}, r = rowInfo || {};
        var ownerId = Number(o.user_id || r.owner_id || 0);
        var handle = String(o.username || r.owner_username || '').replace(/^@+/, '');
        var displayName = o.full_name || r.owner_full_name || (handle ? '@' + handle : t('mwTabOwner'));
        var rank = Number(o.sprint_rank || o.trust?.sprint_rank || W.sprintRank(ownerId) || 0);
        var rel = o.reliability_index != null ? money(o.reliability_index) + '%' : t('mwNew');
        var karma = o.karma != null ? U.n(o.karma) : t('mwNew');
        var contrib = o.contribution_score != null ? money(o.contribution_score) : '0';
        var trustObj = o.trust || null;
        var trustVal = trustObj && trustObj.score != null ? money(trustObj.score) + '%' : (o.reliability_index != null ? money(o.reliability_index) + '%' : t('mwNew'));
        var trustBlockHtml = '<div class="mw-trust-card">' +
            '<div class="mw-trust-summary' + (trustObj?.capped_by_reliability ? ' is-capped' : '') + '">' +
              '<div class="mw-trust-summary-left">' + W.icon('shield', 15) +
              '<div><strong>' + e(t('mwTrustIndexLabel')) + '</strong><small>' + e(trustObj?.capped_by_reliability ? t('mwTrustCappedNote') : t('mwTrustIndexFormula')) + '</small></div></div>' +
              '<span class="mw-trust-summary-score">' + e(trustVal) + '</span></div>' +
            '<div class="mw-owner-stats">' +
              '<div class="mw-owner-stat"><b>' + e(rel) + '</b><small>' + e(t('mwStatReliability')) + '</small></div>' +
              '<div class="mw-owner-stat"><b>' + e(karma) + '</b><small>' + e(t('mwStatKarma')) + '</small></div>' +
              '<button type="button" class="mw-owner-stat is-interactive" data-mw-toggle-contrib aria-expanded="false">' +
              '<b>' + e(contrib) + (rank ? ' · <i class="mw-sprint-inline">#' + e(rank) + '</i>' : '') + '</b>' +
              '<small><span>' + e(t('mwStatContribution')) + '</span>' + W.icon('chevronDown', 12) + '</small></button>' +
            '</div></div>';
        var sprintCalloutHtml = rank > 0
            ? '<div class="mw-sprint-callout" data-mw-sprint-callout><span class="mw-sprint-badge">#' + e(rank) + '</span>' +
              '<span>' + e(t(rank <= 5 ? 'mwSprintPrizeRow' : 'mwSprintActiveRow')) + '</span></div>'
            : '';
        var botBlocked = o.owner_bot_unreachable === true || r.owner_bot_unreachable === true || !!(o.bot_blocked);
        var actHtml = r.owner_activity || r.last_seen_at || r.last_owner_activity ? activity(r) : '';
        var tgBtn = /^[A-Za-z0-9_]{1,32}$/.test(handle)
            ? '<a class="mw-tg-btn" href="https://t.me/' + e(handle) + '" target="_blank" rel="noopener noreferrer">' + W.icon('send', 13) + '<span>' + e(t('mwMessageOwner')) + '</span></a>'
            : '';
        var botNotice = botBlocked ? '<div class="mw-bot-notice">' + W.icon('alertTriangle', 15) + '<span>' + e(t('mwBotBlockedNotice')) + '</span></div>' : '';
        var contribPanel = '<div class="mw-contrib-drawer" data-mw-contrib-drawer hidden>' +
            '<div class="mw-contrib-grid">' + contributionKeys.map(function (key, i) {
                return '<span><span>' + e(t('mkContribution' + i)) + '</span><b>' + e(money(o[key] || 0)) + '</b></span>';
            }).join('') + '</div></div>';
        var sharedCount = collabCount(ownerId);
        var historyHtml = sharedCount > 0
            ? '<div class="mwx-history-note">' + W.icon('exchange', 14) + '<span>' + e(t('mwOwnerHistoryTitle')) + ': ' + e(t('mwOwnerHistoryRow', {n: sharedCount})) + '</span></div>'
            : '';
        var dossierBtn = typeof window.openTesterDossier === 'function' && (handle || ownerId)
            ? '<button type="button" class="lm-action" data-mw-dossier-user="' + e(handle) + '" data-mw-dossier-id="' + ownerId + '" data-mw-dossier-app="' + id(r) + '">' + e(t('mwFullDossier')) + '</button>'
            : '';
        return '<div class="mw-owner-tab-card"><div class="mw-owner-top"><div><strong class="notranslate">' + e(displayName) + '</strong>' +
            '<small>' + (handle ? '@' + e(handle) : '') + (actHtml ? ' ' + actHtml : '') + '</small></div>' + tgBtn + '</div>' +
            botNotice + trustBlockHtml + contribPanel + sprintCalloutHtml + historyHtml + dossierBtn + '</div>';
    }

    function bindSharedTabClicks(sheet, getAppId, getActiveTab, setActiveTab, repaint) {
        sheet.addEventListener('click', function (event) {
            var tabBtn = event.target.closest('[data-mw-sheet-tab]');
            if (tabBtn) { setActiveTab(tabBtn.dataset.mwSheetTab); repaint(); return; }
            var toggleContrib = event.target.closest('[data-mw-toggle-contrib]');
            if (toggleContrib) {
                var drawer = sheet.querySelector('[data-mw-contrib-drawer]');
                if (drawer) {
                    var open = drawer.hidden;
                    drawer.hidden = !open;
                    toggleContrib.setAttribute('aria-expanded', String(open));
                }
                return;
            }
            var shot = event.target.closest('[data-mk-shot]');
            if (shot && typeof window.openFeedbackImageSlider === 'function') {
                var urls = Array.from(sheet.querySelectorAll('[data-mk-src]')).map(function (node) { return node.dataset.mkSrc; });
                window.feedbackMediaRegistry = window.feedbackMediaRegistry || {};
                window.feedbackMediaRegistry.market = urls;
                openFeedbackImageSlider('market', Number(shot.dataset.mkShot) || 0);
                return;
            }
            var dos = event.target.closest('[data-mw-dossier-user]');
            if (dos && typeof window.openTesterDossier === 'function') {
                var modal = document.getElementById('dossier-modal');
                if (modal) modal.style.zIndex = '10022';
                window.openTesterDossier(dos.dataset.mwDossierUser || '', Number(dos.dataset.mwDossierId || 0), Number(dos.dataset.mwDossierApp || getAppId() || 0));
            }
        });
    }

    function openClosedUnifiedSheet(row, mode, initialTab, liveOffer) {
        var W = window.MarketWorkspace, appId = id(row), ownOwner = reputationOwner(row);
        var activeTab = initialTab || 'terms', contract = mode === 'contracts';
        var rawLimit = Number(row.limit_mutual || 12) || 12, occ = Number(row.mutual_testers_count != null ? row.mutual_testers_count : row.current_testers || 0);
        var left = Math.max(0, rawLimit - occ), info = Object.assign({}, row, {tier:liveOffer ? row.scoring?.tier : null, live:!!liveOffer, icon:row.icon_url || row.passport?.icon_url, slotsLeft:liveOffer ? null : left, slotsLimit:liveOffer ? null : rawLimit, category:metadata(row)});
        var eligibleList = !contract && typeof window.getMutualOfferEligibleProjects === 'function' ? window.getMutualOfferEligibleProjects(row) : projectOptions();
        var pickedOwn = Number(projectId) || Number((eligibleList[0] && (eligibleList[0].id || eligibleList[0].app_id)) || 0);
        var sheet = U.sheet(row.name || t('mwTerms'), '<div data-ld-body></div>', {
            className:'mw-deal-sheet',
            onBack:function () { if (activeTab !== 'terms') { activeTab = 'terms'; paintSheet(); return true; } return false; },
            customHeader:renderUnifiedHeader(info) + '<button type="button" data-lm-close aria-label="' + e(t('lmClose')) + '">' + W.icon('close', 17) + '</button>'
        });
        var headerTabs = document.createElement('div');
        headerTabs.className = 'mw-sheet-tabs-slot';
        sheet.querySelector('.lm-sheet-header').insertAdjacentElement('afterend', headerTabs);
        var footEl = document.createElement('footer');
        footEl.className = 'mw-deal-foot';
        footEl.setAttribute('data-ld-foot', '');
        sheet.querySelector('.lm-sheet-body').after(footEl);

        function paintSheet() {
            if (!sheet.isConnected) return;
            headerTabs.innerHTML = renderUnifiedTabs(activeTab);
            var body = sheet.querySelector('[data-ld-body]'), foot = sheet.querySelector('[data-ld-foot]');
            if (activeTab === 'overview') {
                body.innerHTML = renderOverviewTab(info, function () { if (sheet.isConnected && activeTab === 'overview') paintSheet(); });
                foot.innerHTML = '<div class="mw-foot-actions"><button type="button" class="mwx-go" data-mw-back-terms>' + e(t('mwTerms')) + '</button></div>';
                return;
            }
            if (activeTab === 'owner') {
                body.innerHTML = renderOwnerTab(ownOwner, row);
                foot.innerHTML = '<div class="mw-foot-actions"><button type="button" class="mwx-go" data-mw-back-terms>' + e(t('mwTerms')) + '</button></div>';
                return;
            }
            if (liveOffer) {
                const restriction = W.offerRestriction(liveOffer) || t('lmNoProject');
                body.innerHTML = '<section class="mwx-card">' + (window.LiveRouteUI?.offer(liveOffer) || '') +
                    '<p class="lm-caption">' + e(restriction) + '</p></section>';
                foot.innerHTML = '';
                return;
            }
            var closedSynced = Boolean(row.last_sync_date) && Number(row.google_sync_day) >= 1;
            var langVal = row.target_lang && String(row.target_lang).toUpperCase() !== 'ALL' ? String(row.target_lang).toUpperCase() : '';
            var minAnd = Number(row.min_android_version || 0);
            var instr = String(row.instructions || '').trim();
            var closedFacts = '<div class="mw-closed-facts">' +
                '<div class="mw-closed-fact"><span>' + e(t('mwClosedAccessMethod')) + '</span><b>' + e(t(String(row.test_mode || '').toLowerCase() === 'email_list' ? 'mwClosedEmailMode' : 'mwClosedGoogleGroup')) + '</b></div>' +
                (row.is_paid_app ? '<div class="mw-closed-fact is-paid"><span>' + e(t('mwClosedPaidApp')) + '</span><small>' + e(t('mwClosedPaidHint')) + '</small></div>' : '') +
                (row.request_reviews ? '<div class="mw-closed-fact"><span>' + e(t('ldxReview')) + '</span><b>' + e(t('mwClosedReviewYes')) + '</b></div>' : '') +
                (row.extra_reports_enabled && Number(row.extra_reports_reward) > 0 ? '<div class="mw-closed-fact is-extra"><span>' + e(t('mwClosedExtraReportsRow', {n: money(row.extra_reports_reward)})) + '</span></div>' : '') +
                (minAnd > 0 ? '<div class="mw-closed-fact"><span>' + e(t('mwClosedAndroidLabel')) + '</span><b>Android ' + e(minAnd) + '+</b></div>' : '') +
                (langVal ? '<div class="mw-closed-fact"><span>' + e(t('mwClosedLangLabel')) + '</span><b>' + e(langVal) + '</b></div>' : '') +
                (instr ? '<div class="mw-closed-fact is-note"><span>' + e(t('mwClosedInstructionsLabel')) + '</span><small>' + e(instr) + '</small></div>' : '') +
                (closedSynced || Number(row.purchased_protection_days) > 0
                    ? '<div class="mw-closed-fact is-sync"><div><span>' + e(t('mwClosedConsoleSync')) + '</span><b>' +
                      (closedSynced ? e(t('mwClosedConsoleDay', {day: Number(row.google_sync_day)})) : '') +
                      (Number(row.purchased_protection_days) > 0 ? (closedSynced ? ' · ' : '') + e(t('mwClosedProtDays', {n: Number(row.purchased_protection_days)})) : '') +
                      '</b></div><div><span>' + e(t('mwClosedYourObligation')) + '</span><b>' + e(t('mwClosedYourObligationVal')) + '</b></div>' +
                      '<small>' + e(t('mwClosedSyncSeparateNote')) + '</small></div>'
                    : '') +
                '</div>';
            if (contract) {
                var bounty = Number(row.bounty_per_tester || 0);
                var est = typeof window.getContractPossibleTotalReward === 'function' ? Number(window.getContractPossibleTotalReward(bounty)?.total || bounty) : bounty;
                body.innerHTML = '<section class="mwx-card"><p class="mw-closed-slots">' + e(t('mwClosedSlotsLabel', {left:left, limit:rawLimit})) + '</p>' +
                    '<div class="mw-econ-strip">' +
                    '<div class="mw-econ-box"><small>' + e(t('mwEconReward')) + '</small><b class="is-in">+' + money(est || bounty) + ' $BUST</b></div>' +
                    '<div class="mw-econ-box"><small>' + e(t('mwDurationLabel')) + '</small><b>14 ' + (window.lang === 'ru' ? 'дн.' : 'd') + '</b></div>' +
                    '<div class="mw-econ-box"><small>' + e(t('mwReportsLabel')) + '</small><b>5</b></div></div>' +
                    closedFacts +
                    '<p class="lm-caption">' + e(t('mkClosedFixed')) + '</p></section>';
                foot.innerHTML = '<div class="mw-foot-actions"><button type="button" class="mwx-go is-contract" data-mw-closed-submit' + (!available(row) ? ' disabled' : '') + '>' + e(t('mwTakeContract')) + '</button></div>';
                return;
            }
            var ownPickerHtml = eligibleList.length ? '<div class="mw-closed-own-list">' + eligibleList.map(function (p) {
                var pid = id(p);
                return '<button type="button" class="mw-closed-own-btn" data-mw-pick-own="' + pid + '" aria-pressed="' + (pid === pickedOwn) + '"><span class="notranslate">' + e(p.name) + '</span><span>' + (pid === pickedOwn ? W.icon('check', 15) : '') + '</span></button>';
            }).join('') + '</div>' : '<p class="lm-caption">' + e(t('mwNoOwnActive')) + '</p>';
            body.innerHTML = '<section class="mwx-card"><p class="mw-closed-slots">' + e(t('mwClosedSlotsLabel', {left:left, limit:rawLimit})) + '</p>' +
                closedFacts +
                '<div class="mwx-part"><p class="mwx-part-label">' + e(t('mwClosedSelectOwn')) + '</p>' + ownPickerHtml + '</div>' +
                '<p class="lm-caption">' + e(t('mkClosedFixed')) + '</p></section>';
            foot.innerHTML = '<div class="mw-foot-actions"><button type="button" class="mwx-go" data-mw-closed-submit' + (!pickedOwn || !available(row) ? ' disabled' : '') + '>' + e(t('mwPropose')) + '</button></div>';
        }

        bindSharedTabClicks(sheet, function () { return appId; }, function () { return activeTab; }, function (v) { activeTab = v; }, paintSheet);
        sheet.addEventListener('click', function (event) {
            if (event.target.closest('[data-mw-back-terms]')) { activeTab = 'terms'; paintSheet(); return; }
            var ownBtn = event.target.closest('[data-mw-pick-own]');
            if (ownBtn) { pickedOwn = Number(ownBtn.dataset.mwPickOwn); paintSheet(); return; }
            if (!liveOffer && event.target.closest('[data-mw-closed-submit]')) {
                U.close(sheet);
                if (contract && typeof window.joinBounty === 'function') window.joinBounty(appId);
                else if (typeof window.createMutualOffer === 'function') window.createMutualOffer(appId, Number(row.owner_id || ownOwner.user_id), null, {projectId:pickedOwn || projectId, market:true});
            }
        });
        paintSheet();
    }

    function projectChoices(query, identity) {
        if (window.LiveDealUI && LiveDealUI.readProjects) {
            return LiveDealUI.readProjects({target_app_id:query.get('target_app_id'), campaign_id:query.get('campaign_id'), proposer_app_id:query.get('proposer_app_id')}).then(function (rows) { return {result:rows}; });
        }
        var key = identity + '|' + query.toString(), now = Date.now(), entry = projectChoicesCache.get(key);
        if (entry && entry.expires > now) return entry.promise;
        var promise = U.api('/live-deal-projects?' + query).catch(function (error) { projectChoicesCache.delete(key); throw error; });
        projectChoicesCache.set(key, {expires:now + 5000, promise:promise});
        if (projectChoicesCache.size > 30) projectChoicesCache.delete(projectChoicesCache.keys().next().value);
        return promise;
    }

    async function openWorkspaceOffer(key, edit, button, initialTab) {
        var row = activeOfferRows.get(key), model = selectedOffers.get(key);
        if (!row) return;
        if (!model && ['returns', 'mutual-prelaunch', 'isolated'].includes(row._kind)) return open(key, false, initialTab);
        if (!model || uiRequests.has(key)) return;
        var contract = contractMode(), scope = matchScope(), identity = U.auth();
        if (row._kind !== 'live') {
            if (!edit && !initialTab && model.offer.ready) {
                if (contract && typeof window.joinBounty === 'function') return window.joinBounty(id(row));
                if (typeof window.createMutualOffer === 'function') return window.createMutualOffer(id(row), Number(row.owner_id || row.owner_public?.user_id), null, {projectId:projectId, market:true});
            }
            return openClosedUnifiedSheet(row, contract ? 'contracts' : 'mutual', initialTab || 'terms');
        }
        if (model.offer.available === false || (!contract && !scope.length)) {
            return openClosedUnifiedSheet(row, contract ? 'contracts' : 'mutual', initialTab || 'terms', model.offer);
        }
        var infoProfile = {
            app_id:id(row), ownerId:Number(row.owner_id || row.owner_public?.user_id) || 0, name:row.name,
            icon:row.icon_url || row.passport?.icon_url, passport:row.passport || {}, package_name:row.package_name,
            owner:reputationOwner(row), installs:row.scoring?.installs_total, impressions:row.scoring?.impressions,
            category:metadata(row), tier:row.scoring && row.scoring.tier, live:true, row:row
        };
        if (contract) {
            if (model.offer.schemaVersion !== 6) return window.joinBounty(id(row));
            return LiveContracts.join(model.campaign, model.offer.min_days || model.offer.duration_days, model.offer.max_days || model.offer.duration_days,
                model.offer.allowed_sources || [model.source], function () { LiveMarket.refresh(); }, model.offer.web_mode,
                {market:true, editing:edit, days:model.days, source:model.source, openTab:initialTab || 'terms', appProfile:infoProfile, row:row, owner:reputationOwner(row),
                 routes:model.candidates.map(function (c) { return c.offer; }), filters:{source:view.source, term:view.term}});
        }
        uiRequests.add(key);
        if (button) button.disabled = true;
        try {
            var ordered = [model.candidates.find(function (c) { return c.offer === model.offer; }) || {offer:model.offer, compatible:[]}].concat(model.candidates.filter(function (c) { return c.offer !== model.offer; }));
            if ((edit || initialTab) && model.offer.kind === 'closed_bridge') {
                ordered.sort(function (a, b) { return Number(a.offer.kind === 'closed_bridge') - Number(b.offer.kind === 'closed_bridge'); });
            }
            var ownProjects = projectOptions();
            var choicesModel = projectId ? MarketWorkspace.recommendation(row, offerRows(row, 'mutual'), {view:view, mode:'mutual', projects:ownProjects}) : model;
            var primaryOffer = ordered[0].offer;
            var projected = Number(ordered[0].compatible?.[0]?.project?.id || projectId || scope[0]?.id || ownProjects[0]?.id || 0);
            var peeked = window.LiveDealUI && LiveDealUI.peekOptions ? LiveDealUI.peekOptions({market:true, target_app_id:id(row), proposer_app_id:projected, campaign_id:primaryOffer.campaign_id}) : null;
            var result = await LiveDealUI.open({
                target_app_id:id(row), proposer_app_id:projected, campaign_id:primaryOffer.campaign_id,
                source:primaryOffer === model.offer ? model.source : view.source,
                days:primaryOffer === model.offer ? model.days : (view.term && view.term !== '28+' ? Number(view.term) : null),
                mode:primaryOffer.instant_install ? 'instant' : 'request', market:true, editing:!!(edit || initialTab),
                openTab:initialTab || 'terms', flexible:model.flexible, initialOptions:peeked,
                projected_compatible:!!(ordered[0].compatible && ordered[0].compatible.length),
                target_name:row.name, target_icon:row.icon_url || row.passport?.icon_url,
                row:row, owner:reputationOwner(row), appProfile:infoProfile,
                market_projects:ownProjects, scope_projects:scope,
                market_routes:(choicesModel?.candidates || ordered).map(function (c) {
                    return Object.assign({}, c.offer, {
                        matching_projects:(c.compatible || []).map(function (pair) { return {id:Number(pair.project.id), sources:pair.sources, low:pair.low, high:pair.high}; })
                    });
                }),
                market_mode_by_campaign:Object.fromEntries(ordered.map(function (c) { return [c.offer.campaign_id, c.offer.instant_install ? 'instant' : 'request']; }))
            });
            if (result && identity === U.auth()) {
                if (window.LiveExchanges) LiveExchanges.load(true);
                if (window.showToast) showToast(t(result.result?.status === 'pending' ? 'lmSent' : 'lmCreated'));
                LiveMarket.refresh();
                if (typeof window.switchTab === 'function') switchTab('tests');
            }
        } catch (error) {
            if (identity === U.auth() && window.showToast) showToast(t(error.status === 401 || error.status === 403 ? 'lxNoPermission' : 'lmUnavailable'));
        } finally {
            if (button) button.disabled = false;
            uiRequests.delete(key);
        }
    }

    function openMenu(name) {
        if (name === 'sort') {
            var W = window.MarketWorkspace, mode = workspaceMode(), cur = effectiveSort(mode);
            var opts = mode === 'contracts'
                ? [['reward', 'mwSortReward'], ['duration', 'mwSortDuration'], ['activity', 'mwSortActivity'], ['pace', 'mwSortPace']]
                : [['pace', 'mwSortPace'], ['reliability', 'mwSortReliability'], ['duration', 'mwSortDuration'], ['activity', 'mwSortActivity']];
            var layer = U.sheet(t('mwSortBy') || 'Сортировка', '<div class="mk-pick-list">' + opts.map(function (v) {
                var on = cur === v[0];
                return '<button type="button" data-mk-choice="' + e(v[0]) + '" aria-pressed="' + on + '"><span>' + e(t(v[1])) + '</span>' + (on ? W.icon('check', 15) : '') + '</button>';
            }).join('') + '</div>', {presentation:'dialog', className:'mwx-app-sheet'});
            layer.addEventListener('click', function (ev) {
                var choice = ev.target.closest('[data-mk-choice]');
                if (!choice) return;
                sortBy = choice.dataset.mkChoice;
                U.close(layer);
                paint();
            });
            return;
        }
        var options = menus()[name] || [], curVal = name === 'activity' ? author.activity : view[name];
        var s = U.sheet(t('mkFilter' + name), '<div class="mk-pick-list">' + options.map(function (v) {
            return '<button type="button" data-mk-choice="' + e(v[0]) + '" aria-pressed="' + (String(curVal) === String(v[0])) + '">' + e(t(v[1])) + '</button>';
        }).join('') + '</div>', {className:'mwx-app-sheet'});
        s.addEventListener('click', function (ev) {
            var choice = ev.target.closest('[data-mk-choice]');
            if (!choice) return;
            if (name === 'activity') author.activity = choice.dataset.mkChoice;
            else view[name] = choice.dataset.mkChoice;
            U.close(s);
            refreshQuery();
        });
    }

    function counted(nextAuthor, dView) {
        var mode = workspaceMode(), scope = matchScope();
        var mergedView = Object.assign({}, view, dView);
        return filterRowsForMode(mode, scope, mergedView, nextAuthor).list.length;
    }

    function openAuthor() {
        var W = window.MarketWorkspace, draft = Object.assign({}, author);
        var initialLeagueTier = view.league ? 'league:' + view.league : (view.tier ? 'tier:' + view.tier : '');
        var dView = {tier:view.tier, content:view.content, term:view.term, kd:view.kd, source:view.source, reviews:view.reviews, country:view.country, scenario:view.scenario, instant:view.instant, league:view.league, league_tier:initialLeagueTier};
        var m = menus(), flags = [['', 'mwAny'], ['on', 'mwOnly']];

        function group(key, label, options, inView) {
            return '<div class="mk-author-group"><p>' + e(label) + '</p>' + options.map(function (v) {
                var cur = inView ? dView[key] : draft[key];
                if (key === 'scenario' || key === 'instant') cur = cur ? 'on' : '';
                return '<button type="button" data-mk-author-choice="' + (inView ? 'v:' + key : key) + '" data-mk-value="' + e(v[0]) + '" aria-pressed="' + (String(cur) === String(v[0])) + '">' + e(t(v[1])) + '</button>';
            }).join('') + '</div>';
        }
        function partCount() { return [dView.source, dView.term, dView.kd, dView.scenario, dView.reviews, dView.instant].filter(Boolean).length; }
        function partnerCount() { return [draft.activity, draft.reliability, draft.karma, draft.contribution].filter(Boolean).length; }
        function appCount() { return [dView.country, dView.content, phase === 'closed' ? '' : (dView.league || dView.tier)].filter(Boolean).length; }

        function accHeader(idKey, labelKey, count) {
            return '<summary data-mw-acc-sum="' + idKey + '"><span>' + e(t(labelKey)) + '</span><span class="mw-filter-acc-meta">' +
                (count ? '<span class="mw-filter-acc-count">' + count + '</span>' : '') + W.icon('chevronDown', 15) + '</span></summary>';
        }

        var layer = U.sheet(t('mwFilters'),
            '<details class="mw-filter-acc" open>' + accHeader('part', 'mwParticipation', partCount()) +
                group('source', t('mkFiltersource'), m.source, true) +
                group('term', t('mwFilterTermLabel'), m.term, true) +
                group('kd', t('mwFilterKdLabel'), m.kd, true) +
                group('scenario', t('mkScenariosChip'), flags, true) +
                group('reviews', t('rvFilter'), m.reviews, true) +
                group('instant', t('mwAuto'), flags, true) +
            '</details>' +
            '<details class="mw-filter-acc"' + (partnerCount() ? ' open' : '') + '>' + accHeader('partner', 'mwPartner', partnerCount()) +
                group('activity', t('mkActivityFilter'), m.activity) +
                group('reliability', t('mkReliability'), [['', 'mkAny'], ['70', 'mkRel70'], ['85', 'mkRel85'], ['95', 'mkRel95']]) +
                group('karma', t('mkKarmaFilter'), [['', 'mkAnyKarma'], ['50', 'mkKarma50'], ['100', 'mkKarma100'], ['250', 'mkKarma250']]) +
                group('contribution', t('mkContributionFilter'), [['', 'mkAnyContribution'], ['25', 'mkContrib25'], ['100', 'mkContrib100']]) +
            '</details>' +
            '<details class="mw-filter-acc"' + (appCount() ? ' open' : '') + '>' + accHeader('app', 'mwApplication', appCount()) +
                '<button type="button" class="lm-action" data-mw-filter-geo>' + W.icon('globe', 15) + ' <span>' + e(t('lmGeo') + (dView.country ? ' · ' + dView.country : '')) + '</span></button>' +
                group('content', t('mkFiltercontent'), m.content, true) +
                (phase !== 'closed' ? group('league_tier', t('mwFilterLeagueLabel'), m.league_tier, true) : '') +
            '</details>' +
            '<div class="mk-author-actions"><button type="button" data-mk-author-reset>' + e(t('mkReset')) + '</button><button type="button" class="lm-action lm-action-primary" data-mk-author-apply>' + e(t('mkShowCount', {n:counted(draft, dView)})) + '</button></div>', {className:'mwx-app-sheet'});

        function paintApply() {
            layer.querySelectorAll('[data-mk-author-choice]').forEach(function (node) {
                var k = node.dataset.mkAuthorChoice, cur = k.indexOf('v:') === 0 ? dView[k.slice(2)] : draft[k];
                if (k === 'v:scenario' || k === 'v:instant') cur = cur ? 'on' : '';
                node.setAttribute('aria-pressed', String(cur) === String(node.dataset.mkValue));
            });
            [['part', partCount()], ['partner', partnerCount()], ['app', appCount()]].forEach(function (pair) {
                var sum = layer.querySelector('[data-mw-acc-sum="' + pair[0] + '"] .mw-filter-acc-meta');
                if (sum) sum.innerHTML = (pair[1] ? '<span class="mw-filter-acc-count">' + pair[1] + '</span>' : '') + W.icon('chevronDown', 15);
            });
            var apply = layer.querySelector('[data-mk-author-apply]');
            if (apply) apply.textContent = t('mkShowCount', {n:counted(draft, dView)});
        }

        layer.addEventListener('click', function (ev) {
            if (ev.target.closest('[data-mw-filter-geo]') && window.ShowcaseGeo) {
                ShowcaseGeo.openPicker({value:dView.country, titleKey:'lmGeo', anyKey:'lmAll', onChoose:function (v) {
                    dView.country = v || '';
                    var geoSpan = layer.querySelector('[data-mw-filter-geo] span');
                    if (geoSpan) geoSpan.textContent = t('lmGeo') + (v ? ' · ' + v : '');
                    paintApply();
                }});
                return;
            }
            var choice = ev.target.closest('[data-mk-author-choice]');
            if (choice) {
                var k = choice.dataset.mkAuthorChoice, val = choice.dataset.mkValue;
                if (k === 'v:league_tier') {
                    dView.league_tier = val;
                    dView.league = val.indexOf('league:') === 0 ? val.slice(7) : '';
                    dView.tier = val.indexOf('tier:') === 0 ? val.slice(5) : '';
                } else if (k.indexOf('v:') === 0) {
                    var vk = k.slice(2);
                    dView[vk] = (vk === 'scenario' || vk === 'instant') ? val === 'on' : val;
                } else {
                    draft[k] = val;
                }
                paintApply();
                return;
            }
            if (ev.target.closest('[data-mk-author-reset]')) {
                draft = {reliability:'', karma:'', contribution:'', activity:''};
                dView = {tier:'', content:'', term:'', kd:'', source:'', reviews:'', country:'', scenario:false, instant:false, league:'', league_tier:''};
                var geoSpan = layer.querySelector('[data-mw-filter-geo] span');
                if (geoSpan) geoSpan.textContent = t('lmGeo');
                paintApply();
                return;
            }
            if (ev.target.closest('[data-mk-author-apply]')) {
                author = draft;
                Object.assign(view, dView);
                U.close(layer);
                refreshQuery();
            }
        });
    }

    function openGuide() {
        var W = window.MarketWorkspace;
        var items = [
            ['exchange', 'mwGuideMutualTitle', 'mwGuideMutualDesc'],
            ['lock', 'mwGuideClosedTitle', 'mwGuideClosedDesc'],
            ['bolt', 'mwGuideLiveTitle', 'mwGuideLiveDesc'],
            ['layers', 'mwGuideExtrasTitle', 'mwGuideExtrasDesc']
        ];
        U.sheet(t('mkGuideTitle'), '<div class="mw-guide-sheet">' + items.map(function (c) {
            return '<article class="mw-guide-card"><span class="mw-guide-ico">' + W.icon(c[0], 18) + '</span><div><strong>' + e(t(c[1])) + '</strong><p>' + e(t(c[2])) + '</p></div></article>';
        }).join('') + '</div>', {presentation:'dialog', className:'mwx-app-sheet'});
    }

    function openPicker() {
        var W = window.MarketWorkspace, items = myProjects();
        U.sheet(t('mkPickProject'), '<div class="mk-pick-list">' + items.map(function (p) {
            var on = !!(data && !data.radarAll && Number(data.radarId) === Number(p.id));
            return '<button type="button" data-mk-pick="' + e(p.id) + '" aria-pressed="' + on + '"><strong class="notranslate">' + e(p.name) + '</strong><small>' + e(p.phase === 'live' ? t('mkLiveShort', {tier:p.tier || '—', score:money(p.score)}) : t('mkClosedDay', {day:p.day || '—'})) + '</small></button>';
        }).join('') + '<button type="button" data-mk-pick="all" aria-pressed="' + (!!(data && data.radarAll)) + '"><span>' + W.icon('projects', 15) + ' <strong>' + e(t('mkAllMine')) + '</strong></span></button></div>', {className:'mwx-app-sheet'});
    }

    document.addEventListener('pointerdown', function (ev) {
        var btn = ev.target.closest('[data-mw-terms],[data-mw-confirm]');
        if (!btn || !window.LiveDealUI || !LiveDealUI.readOptions || contractMode()) return;
        var key = btn.dataset.mwTerms || btn.dataset.mwConfirm;
        var row = activeOfferRows.get(key), model = selectedOffers.get(key);
        if (!row || !model || row._kind !== 'live') return;
        var projId = Number((model.pair && model.pair.project && model.pair.project.id) || projectId || matchScope()[0]?.id || 0);
        if (projId && model.campaign) {
            LiveDealUI.readOptions({market:true, target_app_id:id(row), proposer_app_id:projId, campaign_id:model.campaign}).catch(function () {});
        }
    });

    document.addEventListener('click', function (ev) {
        var pick = ev.target.closest('[data-mk-radar-pick]');
        if (pick) { ev.preventDefault(); ev.stopPropagation(); openPicker(); return; }
        var bot = ev.target.closest('[data-mk-bot]');
        if (bot) { ev.preventDefault(); ev.stopPropagation(); if (window.showToast) showToast(t('marketBotUnreachableHint'), 6000); return; }
        var issue = ev.target.closest('[data-mk-access]');
        if (issue) { ev.preventDefault(); ev.stopPropagation(); if (typeof window.openMarketAccessIssue === 'function') openMarketAccessIssue(Number(issue.dataset.app || 0), issue.dataset.own === '1', issue.dataset.user || '', issue.dataset.mode || 'google_group', ev); return; }
        var block = ev.target.closest('[data-mk-block]');
        if (block) {
            ev.preventDefault(); ev.stopPropagation();
            var card = block.closest('[data-mw-card]');
            var bRow = card && activeOfferRows.get(card.dataset.mwCard);
            if (bRow && typeof window.showMarketBlockReason === 'function') window.showMarketBlockReason(Number(bRow.owner_id || 0));
            return;
        }
        var clear = ev.target.closest('[data-mk-clear]');
        if (clear) {
            ev.preventDefault(); ev.stopPropagation();
            var k = clear.dataset.mkClear;
            if (k === 'search') { view.search = ''; searchOpen = false; clearTimeout(searchTimer); }
            else if (k === 'league_tier') { view.league = ''; view.tier = ''; }
            else if (k === 'termkd') { view.term = ''; view.kd = ''; }
            else if (k.indexOf('author:') === 0) author[k.slice(7)] = '';
            else if (k === 'instant' || k === 'scenario') view[k] = false;
            else view[k] = '';
            refreshQuery();
            return;
        }

        var openTabEl = ev.target.closest('[data-mw-open-tab]');
        if (openTabEl) { openWorkspaceOffer(openTabEl.dataset.mwKey, true, openTabEl, openTabEl.dataset.mwOpenTab); return; }

        var button = ev.target.closest('[data-mw-mode],[data-mw-phase],[data-mw-recruit],[data-mw-mass],[data-mw-sort],[data-mw-terms],[data-mw-confirm],[data-mw-status],[data-mw-new-project],[data-mw-load-guests],[data-mw-more],[data-mw-intro]');
        if (button) {
            var d = button.dataset;
            if (d.mwMode) { sortBy = ''; view.section = d.mwMode === 'contracts' ? 'contracts' : 'all'; refreshQuery(); return; }
            if (d.mwPhase) {
                var prev = phase; phase = d.mwPhase;
                if (prev === 'closed' && phase !== 'closed' && dirtyLiveQuery) refreshQuery();
                else paint();
                return;
            }
            if ('mwSort' in d) { openMenu('sort'); return; }
            if ('mwRecruit' in d) {
                var projects = recruitmentProjects(), chosen = projects.find(function (p) { return String(p.id) === projectId; });
                if (chosen && typeof window.openAttractTestersSheet === 'function') { window.openAttractTestersSheet(Number(chosen.id), {fromMarket:true}); return; }
                var picker = !chosen && projects.length > 1 ? '<select class="gtw-input" data-mw-recruit-project aria-label="' + e(t('mwForProject')) + '">' + projects.map(function (p) { return '<option value="' + e(p.id) + '">' + e(p.name) + '</option>'; }).join('') + '</select>' : '';
                var s = U.sheet(t('mwRecruitTools'), '<div class="mw-recruit-tools"><strong>' + e(t('mwForProject')) + '</strong>' + (picker || ((projects[0] && e(projects[0].name)) || '')) +
                    (projects.length ? '<button type="button" class="lm-action" data-mw-mass>' + e(t('mwOpen')) + '</button>' : '<small>' + e(t('lmNoProject')) + '</small>') + '</div>', {className:'mwx-app-sheet'});
                s.dataset.mwRecruitSheet = '1';
                return;
            }
            if ('mwMass' in d) {
                var rProjects = recruitmentProjects(), rSheet = button.closest('[data-mw-recruit-sheet]');
                var selected = rSheet?.querySelector('[data-mw-recruit-project]')?.value || rProjects.find(function (p) { return String(p.id) === projectId; })?.id || rProjects[0]?.id;
                if (selected && typeof window.openAttractTestersSheet === 'function') { if (rSheet) U.close(rSheet); window.openAttractTestersSheet(Number(selected), {fromMarket:true}); }
                return;
            }
            if (d.mwTerms || d.mwConfirm) { openWorkspaceOffer(d.mwTerms || d.mwConfirm, !!d.mwTerms, button); return; }
            if (d.mwStatus) {
                var statusKeys = {auto:['mwAuto', 'mwAutoHint'], approval:['mwByApproval', 'mwApprovalHint'], schedule:['mwSchedule', 'mwScheduleHint'], queue:['mwQueueStatus', 'ldxQueueNotice']};
                var details = d.mwStatus.split(',').filter(function (sk) { return statusKeys[sk]; }).map(function (sk) {
                    var item = statusKeys[sk]; return '<section class="mw-status-explanation"><strong>' + e(t(item[0])) + '</strong><p>' + e(t(item[1])) + '</p></section>';
                }).join('');
                U.sheet(t('mwStatusTitle'), details, {presentation:'dialog', className:'mwx-app-sheet'});
                return;
            }
            if ('mwNewProject' in d) { if (typeof window.switchTab === 'function') switchTab('projects'); if (typeof window.openAddProjectChooser === 'function') window.openAddProjectChooser(); return; }
            if ('mwLoadGuests' in d) { showGuests(); return; }
            if ('mwMore' in d) {
                var shown = Number(root.querySelector('.mw-feed-count')?.textContent);
                if (visibleOffers >= shown) LiveMarket.more();
                visibleOffers += pageSize;
                paint();
                return;
            }
            if ('mwIntro' in d) { introDismissed = true; try { localStorage.setItem(introKey(), '1'); } catch (_) {} paint(); return; }
        }

        var b = ev.target.closest('[data-mk-section],[data-mk-all],[data-mk-toggle],[data-mk-league],[data-mk-league-all],[data-mk-geo],[data-mk-project],[data-market-radar],[data-mk-more],[data-mk-inactive],[data-mk-inactive-more],[data-mk-menu],[data-mk-author],[data-mk-pick],[data-mk-search-toggle],[data-mk-clear-all],[data-mk-guide],[data-mw-community-sprint],[data-mw-community-catalogue]');
        if (!b) return;
        if (b.hasAttribute('data-mw-community-sprint') && typeof window.showContributionInfo === 'function') { window.showContributionInfo({tab:'current'}); return; }
        if (b.hasAttribute('data-mw-community-catalogue')) { catalogue(); return; }
        if (b.hasAttribute('data-mk-guide')) return openGuide();
        if (b.hasAttribute('data-mk-clear-all')) {
            view.content = ''; view.country = ''; view.reviews = ''; view.instant = false; view.scenario = false;
            view.source = ''; view.term = ''; view.kd = ''; view.tier = ''; view.league = ''; view.search = ''; searchOpen = false;
            author = {reliability:'', karma:'', contribution:'', activity:''};
            refreshQuery();
            return;
        }
        if (b.hasAttribute('data-mk-inactive-more')) { LiveMarket.loadDormant(true); return; }
        if (b.hasAttribute('data-mk-inactive')) { inactiveFilter = b.dataset.mkInactive; inactiveOpen = true; paint(); return; }
        if (b.hasAttribute('data-market-radar')) { ev.preventDefault(); LiveMarket.openRadar(Number(b.dataset.marketRadar)); return; }
        if (b.hasAttribute('data-mk-project')) return open(b.dataset.mkProject, !!ev.target.closest('[data-mk-mutual]'));
        if (b.hasAttribute('data-mk-section')) return show(b.dataset.mkSection);
        if (b.hasAttribute('data-mk-all')) return show(b.dataset.mkAll);
        if (b.hasAttribute('data-mk-more')) return LiveMarket.more();
        if (b.hasAttribute('data-mk-league-all')) { view.section = 'live'; view.league = ''; view.tier = b.dataset.mkLeagueAll; refreshQuery(); return; }
        if (b.hasAttribute('data-mk-league')) { view.league = b.dataset.mkLeague; refreshQuery(); return; }
        if (b.hasAttribute('data-mk-toggle')) { view[b.dataset.mkToggle] = !view[b.dataset.mkToggle]; refreshQuery(); return; }
        if (b.hasAttribute('data-mk-geo') && window.ShowcaseGeo) ShowcaseGeo.openPicker({value:view.country, titleKey:'lmGeo', anyKey:'lmAll', onChoose:function (code) { view.country = code || ''; refreshQuery(); }});
        if (b.hasAttribute('data-mk-menu')) return openMenu(b.dataset.mkMenu);
        if (b.hasAttribute('data-mk-author')) return openAuthor();
        if (b.hasAttribute('data-mk-pick')) { LiveMarket.selectPriority(b.dataset.mkPick); var sOverlay = b.closest('.lm-sheet-overlay'); if (sOverlay) U.close(sOverlay); return; }
        if (b.hasAttribute('data-mk-search-toggle')) {
            searchOpen = !searchOpen;
            if (!searchOpen && view.search) { view.search = ''; clearTimeout(searchTimer); refreshQuery(); }
            else paint();
            if (searchOpen) root.querySelector('[data-mk-search]')?.focus();
            else root.querySelector('[data-mk-search-toggle]')?.focus();
            return;
        }
    });

    document.addEventListener('change', function (event) {
        if (event.target.hasAttribute('data-mw-project-context')) {
            projectId = event.target.value; visibleOffers = pageSize; paint();
            root.querySelector('[data-mw-project-context]')?.focus();
            return;
        }
        if (event.target.dataset && event.target.dataset.mkFilter) {
            view[event.target.dataset.mkFilter] = event.target.value;
            refreshQuery();
        }
    });

    document.addEventListener('focusout', function (ev) {
        if (!ev.target.hasAttribute || !ev.target.hasAttribute('data-mk-search') || ev.target.value) return;
        if (ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest('.mw-search-box')) return;
        searchOpen = false;
        paint();
    });

    document.addEventListener('toggle', function (ev) {
        if (ev.target.classList && ev.target.classList.contains('mk-inactive')) {
            inactiveOpen = ev.target.open;
            if (inactiveOpen && window.LiveMarket) LiveMarket.loadDormant(false);
        }
    }, true);

    document.addEventListener('input', function (ev) {
        if (ev.target.hasAttribute('data-mk-search')) {
            view.search = ev.target.value;
            clearTimeout(searchTimer);
            searchTimer = setTimeout(refreshQuery, 260);
        }
    });

    function refreshLegacy() {
        if (frame) return;
        frame = requestAnimationFrame(function () { frame = 0; paint(); });
    }

    function update(node, snapshot) {
        root = node; data = snapshot;
        var who = U.auth();
        if (actor !== who) {
            actor = who; projectId = ''; phase = 'all'; sortBy = ''; dirtyLiveQuery = false; extrasOpen = false;
            introDismissed = false; radarOpen = false; searchOpen = false;
            author = {reliability:'', karma:'', contribution:'', activity:''};
            view = {section:'all', search:'', content:'', country:'', reviews:'', instant:false, scenario:false, source:'', term:'', kd:'', league:'', tier:''};
        }
        root.classList.add('mk-enabled');
        var host = root.querySelector('#market-storefront');
        if (!host) { host = document.createElement('div'); host.id = 'market-storefront'; root.appendChild(host); }
        paint();
        document.querySelectorAll('[data-market-radar]').forEach(function (b) {
            var r = (data.radar || []).find(function (row) { return Number(row.app_id) === Number(b.dataset.marketRadar); });
            if (r) b.textContent = t('mkRadarBadge', {tier:r.scoring.tier || '—', rank:r.rank});
        });
    }

    function paint() {
        if (!root) return;
        var host = root.querySelector('#market-storefront');
        if (!host) return;
        var active = document.activeElement, searchFocused = active && active.hasAttribute('data-mk-search'), cursor = searchFocused ? active.selectionStart : null;
        paintWorkspace(host);
        if (searchFocused) {
            var input = host.querySelector('[data-mk-search]');
            if (input) { input.focus({preventScroll:true}); if (cursor != null) try { input.setSelectionRange(cursor, cursor); } catch (_) {} }
        }
    }

    function refreshQuery() {
        visibleOffers = pageSize;
        if (phase === 'closed') {
            dirtyLiveQuery = true;
            paint();
            return Promise.resolve();
        }
        dirtyLiveQuery = false;
        var pending;
        if (window.LiveMarket && LiveMarket.filter) {
            pending = LiveMarket.filter({
                source:view.source, term:view.term, kd:view.kd, country:view.country,
                instant:view.instant, reviews:view.reviews === 'available', reviewFilter:view.reviews,
                contracts:view.section === 'contracts', offerMode:workspaceMode() === 'contracts' ? 'contract' : 'mutual',
                search:view.search, content:view.content, scenario:view.scenario, league:view.league, tier:view.tier,
                minReliability:author.reliability, minKarma:author.karma, minContribution:author.contribution, ownerActivity:author.activity
            });
        }
        paint();
        return pending;
    }

    function passportHead(row) { return renderUnifiedHeader(Object.assign({}, row, {icon:row.icon_url || row.passport?.icon_url, tier:row.scoring && row.scoring.tier, category:metadata(row)})); }
    function passportRest(row) { return renderOverviewTab(Object.assign({}, row, {icon:row.icon_url || row.passport?.icon_url, tier:row.scoring && row.scoring.tier})); }
    function about(row) { return passportHead(row) + passportRest(row); }
    function closedModes(row) {
        var count = Number(row.mutual_testers_count != null ? row.mutual_testers_count : row.current_testers || 0), limit = Number(row.limit_mutual || 12) || 12, left = Math.max(0, limit - count);
        return '<section class="mk-deal-modes"><p>' + e(t('mkClosedSlots', {left:left, limit:limit})) + '</p><p>' + e(t('mkClosedFixed')) + '</p></section>';
    }
    function feedBlock(item, kind) { return typeof window.renderFeedCard === 'function' ? renderFeedCard(item, kind) : ''; }

    function open(key, focusDeal, initialTab) {
        var row = allRows().find(function (p) { return p._key === key; }) || activeOfferRows.get(key);
        if (!row && String(key).startsWith('guest:')) {
            var guest = array('guestProjects').find(function (item) { return 'guest:' + String(item.id || item.package_name) === key; });
            if (guest) row = Object.assign({}, guest, {_kind:'guest', _key:key});
        }
        if (!row) {
            if (String(key).indexOf('app:') === 0) {
                var missing = Number(String(key).slice(4));
                if (LiveMarket.open(missing, focusDeal) === false && LiveMarket.openFromLink) LiveMarket.openFromLink(missing);
            }
            return;
        }
        if (row._kind === 'live' || publishedLive(row)) {
            if (activeOfferRows.has(key)) return openWorkspaceOffer(key, true, null, initialTab);
            if (LiveMarket.open(id(row), focusDeal) === false && LiveMarket.openFromLink) LiveMarket.openFromLink(id(row));
            return;
        }
        if (row._kind !== 'guest' && row._kind !== 'isolated') {
            return openClosedUnifiedSheet(row, contractMode() ? 'contracts' : 'mutual', initialTab || 'terms');
        }
        var body = passportHead(row) + (row._kind === 'guest' ? '' : closedModes(row));
        if (row._kind === 'guest' && typeof window.renderGuestProjectCard === 'function') body += renderGuestProjectCard(row);
        else body += feedBlock(row, row._kind);
        body += passportRest(row);
        var layer = U.sheet(t('mkAbout'), body);
        layer.addEventListener('click', function (ev) {
            var shot = ev.target.closest('[data-mk-shot]');
            if (shot && typeof window.openFeedbackImageSlider === 'function') {
                var urls = Array.from(layer.querySelectorAll('[data-mk-src]')).map(function (node) { return node.dataset.mkSrc; });
                window.feedbackMediaRegistry = window.feedbackMediaRegistry || {};
                window.feedbackMediaRegistry.market = urls;
                openFeedbackImageSlider('market', Number(shot.dataset.mkShot) || 0);
                return;
            }
            var action = ev.target.closest('.market-card button[onclick]');
            if (action && !action.disabled) U.close(layer);
        }, true);
    }

    function show(section) {
        view.section = section;
        if (section === 'live') phase = 'live';
        if (section === 'sandbox') phase = 'closed';
        return refreshQuery();
    }

    function selectTier(tier) { view.section = 'live'; phase = 'live'; view.league = ''; view.tier = String(tier || ''); }
    function showForProject(pid) { projectId = Number(pid) > 0 ? String(pid) : ''; phase = 'all'; view.section = 'all'; return refreshQuery(); }

    function openRadar() {
        var scope = projectOptions(), current = data && !data.radarAll && data.radarId, layer = U.sheet(t('lmRadar'),
            '<label class="mw-project"><span>' + e(t('mkPickProject')) + '</span><select data-mw-radar-context><option value="all">' + e(t('mkAllMine')) + '</option>' +
            scope.map(function (p) { return '<option value="' + e(p.id) + '"' + (Number(current) === Number(p.id) ? ' selected' : '') + '>' + e(p.name) + '</option>'; }).join('') +
            '</select></label><div data-mw-radar-body>' + LiveMarket.radarHtml() + '</div>');
        layer.addEventListener('change', function (event) {
            if (!event.target.matches('[data-mw-radar-context]')) return;
            current = event.target.value; LiveMarket.selectPriority(current);
            layer.querySelector('[data-mw-radar-body]').innerHTML = LiveMarket.radarHtml();
        });
        layer.addEventListener('click', function (event) {
            var tier = event.target.closest('[data-lm-tier],[data-lm-tier-show]');
            if (tier) {
                if (tier.dataset.lmTierShow) { U.close(layer); switchTab('market'); selectTier(tier.dataset.lmTierShow); refreshQuery(); }
                else { LiveMarket.expandTier(Number(tier.dataset.lmTier)); layer.querySelector('[data-mw-radar-body]').innerHTML = LiveMarket.radarHtml(); }
                return;
            }
            if (event.target.closest('[data-mk-suitable]')) { U.close(layer); switchTab('market'); showForProject(current); }
        });
    }

    function guestCard(row) {
        var text = String(row.instructions || row.description || row.pitch || '');
        return '<article class="mk-guest-card"><button type="button" data-mk-project="' + e(row._key) + '"><strong class="notranslate">' +
            e(row.name || row.app_name || row.package_name || t('lmProject')) + '</strong><small>' +
            e(row.owner_username ? '@' + String(row.owner_username).replace(/^@+/, '') : t('mkGuestsChip')) + '</small></button>' +
            (text ? '<details><summary>' + e(t('mkGuestDetails')) + '</summary><p>' + e(text) + '</p></details>' : '') + '</article>';
    }

    async function showGuests() {
        if (guestLoading) return;
        var sheet = U.sheet(t('mkGuestsChip'), '<p role="status">' + e(t('lmLoading')) + '</p>');
        guestLoading = true;
        try {
            if (typeof window.loadGuestApps === 'function') await window.loadGuestApps();
            if (!sheet.isConnected) return;
            var guests = array('guestProjects').map(function (row) { return Object.assign({}, row, {_key:'guest:' + String(row.id || row.package_name)}); });
            sheet.querySelector('.lm-sheet-body').innerHTML = guests.length ? guests.map(guestCard).join('') : '<p>' + e(t(window._guestProjectsLoadError ? 'lmError' : 'mwGuestEmpty')) + '</p>';
        } catch (_) {
            if (sheet.isConnected) sheet.querySelector('.lm-sheet-body').textContent = t('lmError');
        } finally { guestLoading = false; }
    }

    function catalogue() {
        var identity = U.auth(), offset = 0, pending = false, rows = new Map();
        var sheet = U.sheet(t('mwCatalogue'), '<div class="mw-community-links"><button type="button" data-mw-catalogue-radar>' + e(t('lmRadar')) + ' ›</button></div>' +
            '<div class="mw-catalogue-list" data-mw-catalogue-list></div><p class="lm-caption" data-mw-catalogue-status role="status"></p><button type="button" class="lm-action" data-mw-catalogue-more hidden>' + e(t('lmMore')) + '</button>');
        var list = sheet.querySelector('[data-mw-catalogue-list]'), status = sheet.querySelector('[data-mw-catalogue-status]'), more = sheet.querySelector('[data-mw-catalogue-more]');
        function add(items) {
            items.forEach(function (row) { if (id(row) && !row.showcase_read_only && row._kind !== 'isolated') rows.set(id(row), row); });
            var groups = new Map([1, 2, 3, 4, 5, 'live', 'closed'].map(function (group) { return [group, []]; }));
            rows.forEach(function (row) {
                var tier = Number(row.scoring?.tier);
                groups.get(groups.has(tier) ? tier : publishedLive(row) ? 'live' : 'closed').push(row);
            });
            list.innerHTML = Array.from(groups).filter(function (group) { return group[1].length; }).map(function (group) {
                var key = group[0], title = typeof key === 'number' ? t('lmTier', {n:key}) : t(key === 'live' ? 'mwCatalogueCalibrating' : 'mkClosedTest');
                return '<section class="mw-catalogue-group"><h3>' + e(title) + '</h3>' + group[1].map(function (row) {
                    var name = row.name || t('lmProject'), icon = row.icon_url || row.passport?.icon_url;
                    return '<button type="button" class="lm-action mw-catalogue-app" data-mw-catalogue-app="' + id(row) + '"><span class="mw-app-icon">' +
                        (/^https:\/\//i.test(icon || '') ? '<img src="' + e(icon) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : e(name.slice(0, 1))) +
                        '</span><strong class="notranslate">' + e(name) + '</strong><span aria-hidden="true">›</span></button>';
                }).join('') + '</section>';
            }).join('');
        }
        async function load() {
            if (pending) return; pending = true; more.disabled = true; status.textContent = t('lmLoading');
            try {
                var response = await U.api('/live-market/catalogue?limit=30&offset=' + offset);
                if (!sheet.isConnected || identity !== U.auth()) return;
                add(response.rows || []); offset += 30; more.hidden = !response.has_more; more.textContent = t('lmMore'); status.textContent = rows.size ? '' : t('mkNoResults');
            } catch (error) {
                if (!sheet.isConnected || identity !== U.auth()) return;
                status.textContent = t(error.status === 404 ? 'mwPhaseApiMissing' : 'mwLoadError');
                more.hidden = false; more.textContent = t('mwCatalogueRetry');
            } finally { pending = false; more.disabled = false; }
        }
        sheet.addEventListener('click', function (event) {
            if (event.target.closest('[data-mw-catalogue-more]')) return load();
            if (event.target.closest('[data-mw-catalogue-radar]')) return LiveMarket.openRadar();
            var app = event.target.closest('[data-mw-catalogue-app]');
            if (app) { var r = rows.get(Number(app.dataset.mwCatalogueApp)); if (r) U.sheet(t('mwPassport'), about(r)); }
        });
        load();
    }

    window.MarketStorefront = {
        update:update, about:about, passportHead:passportHead, passportRest:passportRest,
        contractsFirst:contractMode, projectContext:function () { return projectId || null; },
        show:show, showGuests:showGuests, showForProject:showForProject, selectTier:selectTier,
        openRadar:openRadar, refreshLegacy:refreshLegacy,
        renderUnifiedHeader:renderUnifiedHeader, renderUnifiedTabs:renderUnifiedTabs,
        renderOverviewTab:renderOverviewTab, renderOwnerTab:renderOwnerTab,
        bindSharedTabClicks:bindSharedTabClicks
    };
})();
