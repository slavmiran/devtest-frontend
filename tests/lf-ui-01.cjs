const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'C:/Users/moska/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root = path.resolve(__dirname,'..');
const origin = 'http://fixture.local';
const shots = process.env.LF_TEST_ARTIFACTS;
const language = process.env.LF_TEST_LANGUAGE || 'ru';
const width = Number(process.env.LF_TEST_WIDTH || 390);
const theme = process.env.LF_TEST_THEME || 'dark';
if (shots) fs.mkdirSync(shots,{recursive:true});
const live = id => ({app_id:id, name:id===71?'Habit Flow':'AI Assistant', phase:'live', status:'completed',
    is_visible:true, feedback_new_count:id===71?3:0, testers:[], live_metrics:{source:'devtesthub_live', as_of:new Date().toISOString(), boundary_available:true,
        market:{market_score:id===71?742:0}, health_score:id===71?81:null, active_users:id===71?24:0,
        installs:{total:18, daily_7d:id===71?[1,2,1,3,2,5,4]:null}, reviews:{total:0}, keywords:[]}});
const closed = {app_id:73, name:'Photo Studio', phase:'testing', status:'active', mode:'mutual',
    created_at:new Date().toISOString(), google_sync_day:3, limit_mutual:12,testers:[]};

(async () => {
    const browser = await chromium.launch({channel:'chrome'});
    try {
        const page = await browser.newPage({viewport:{width,height:860},colorScheme:theme,reducedMotion:'reduce'});
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        let projects = [];
        let mode = 'pending';
        let pending = false;
        const preview = {id:'test-request', state:'preview', package_name:'test.app',passport:{title:'AI Assistant',summary:'An app for notes'}};
        await page.addInitScript(({base, language, theme}) => {
            localStorage.setItem('hideDeleteReminder','true');
            window.__API_BASE__ = base + '/api';
            window.Telegram = {WebApp:{initData:'signed-fixture',
                initDataUnsafe:{user:{id:880,language_code:language,username:'test_user',first_name:'Developer'}},
                themeParams:{},colorScheme:theme,expand(){},ready(){},onEvent(){},offEvent(){},
                HapticFeedback:{selectionChanged(){},impactOccurred(){}},BackButton:{show(){},hide(){},onClick(){},offClick(){}}}};
        },{base:origin, language, theme});
        await page.route('**/*', route => {
            const url = new URL(route.request().url());
            const p = url.pathname;
            if (url.origin !== origin) return route.fulfill({contentType:'application/javascript',body:''});
            if (p === '/api/users/me/profile/sync') return route.fulfill({json:{status:'success',user_id:880,username:'test_user',interface_language:language}});
            if (p === '/api/projects/880') return route.fulfill({json:{status:'success',projects}});
            if (p.endsWith('/campaigns')) return route.fulfill({json:{status:'success',campaigns:[{id:90,app_id:71,kind:'closed_bridge',status:'active',revision:1,
                    total_slots:14,free_occupied:7,overlimit_cost:10,control_days:[1,4,7,10,14],additional_reports:[]}],
                project_control:{pool_available:2450, reserved_bust:180, reserves:{total:180,bridge:40,checkpoints:20,contracts:90,scenarios:30,reviews:0,extensions:0}, admission_mode:'request_only',queue_count:2, parameters:{},policy:{mode:'free'}},pace:{mode:'free',accepting:true}}});
            if (p.endsWith('/live-ownership/preview')) return route.fulfill({json:{status:'success',result:preview}});
            if (p.endsWith('/live-ownership/test-request/confirm')) {
                if (mode==='pending') {pending=true;return route.fulfill({json:{status:'success',result:{state:'admin_pending'}}});}
                projects.push(live(72));
                return route.fulfill({json:{status:'success',result:{app_id:72}}});
            }
            if (p.endsWith('/live-results/summary')) return route.fulfill({json:{status:'success',summary:{pending:{total:2,in_scope:2,previous_period:0},feedback:{bugs:{total:1,pending:1},ideas:{total:1,pending:1},impressions:{total:0,pending:0},reviews_legacy:{total:0,pending:0}},scenarios:{accepted:0,pending:0,total:0},reports:{total:0,with_comments:0,with_video:0,first_text_proof_id:0,first_video_proof_id:0},coverage:{models_count:0,android_versions_count:0,countries_count:0,screenshots_count:0},archive:{has_closed_history:false,closed_reports_count:0,closed_feedback_count:0,closed_reviews_count:0},meta:{scope:'live',current_run:1,has_multiple_runs:false}}}});
            if (p.endsWith('/live-ownership')) return route.fulfill({json:{status:'success',result:{requests:pending?[{...preview,state:'admin_pending'}]:[]}}});
            if (p.startsWith('/api/')) return route.fulfill({json:{status:'success',items:[]}});
            const file = path.resolve(root,'.'+(p==='/'?'/index.html':decodeURIComponent(p)));
            const types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml'};
            return fs.existsSync(file)?route.fulfill({contentType:types[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)}):route.fulfill({status:404});
        });
        const shot = async name => {
            assert(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth));
            if (shots) await page.screenshot({path:path.join(shots,name+'.png'),fullPage:false});
        };
        await page.goto(origin);
        await page.waitForFunction(() => window.currentUser?.username==='test_user');
        await page.locator('.lf-bottom [data-i18n="mwProjectsNav"]').click();
        assert.match(await page.locator('.lf-bottom [data-i18n="mwTasksNav"]').innerText(),language === 'ru' ? /Активность/ : /Activity/);
        await page.locator('.lf-empty-cta').waitFor();
        await shot('02-empty');
        await page.locator('.lf-empty-cta').click();
        await page.locator('#add-project-chooser-overlay.is-open').waitFor();
        assert.equal(await page.locator('#add-project-chooser-overlay [data-live-community]').count(),0);
        await shot('03-format');
        const submit = async () => {
            await page.locator('.add-project-chooser-option--boost').click();
            await page.locator('[data-la-link]').fill('com.test.example');
            await page.locator('[data-la="preview"]').click();
            await page.locator('[data-la="confirm"]').click();
        };
        await submit();
        await page.locator('.la-pending-view').waitFor();
        assert.equal(await page.locator('#lf-project-space:visible').count(),0);
        await page.locator('[data-la="close-pending"]').click();
        await page.keyboard.press('Escape');
        pending = false;
        projects = [live(71),closed];
        await page.evaluate(() => loadProjects(false,true));
        const row = page.locator('#project-card-71 .pp-row-main');
        await row.waitFor();
        await shot('01-list');
        await page.locator('#project-card-73 .pp-row-main').click();
        assert(await page.locator('#project-card-73').evaluate(card => card.classList.contains('pp-row-open')));
        await page.locator('#project-card-73 .pp-row-main').click();
        await row.click();
        await page.locator('.lf-graph').waitFor();
        await shot('06-active');
        await page.locator('[data-lf-action="review-queue"]').click();
        await page.locator('[data-lf-tab="results"][aria-pressed="true"]').waitFor();
        await page.locator('.lf-results-ws').waitFor();
        await page.locator('[data-lf-tab="overview"]').click();
        await page.locator('[data-lf-tab="manage"]').click();
        await shot('07-manage');
        assert.equal(await page.locator('[data-lf-tab]').count(), 5);
        assert.equal(await page.locator('.lf-management [data-lf-action="publication"]').count(), 0);
        // Redistributed Publications check inside Project Settings
        await page.locator('.lf-project-head [data-lf-action="settings"]').click();
        await page.locator('.lf-settings').waitFor();
        assert.equal(await page.locator('#settings-drawer-71.active').count(), 0);
        await page.locator('.lf-settings [data-lf-action="mg-passport"]').waitFor();
        await page.locator('.lf-settings [data-lf-action="mg-topic"]').waitFor();
        await shot('management-project-settings');
        await page.locator('.lf-settings [data-lf-action="settings-pin"]').click();
        await page.locator('.lf-header-pin').waitFor();
        await page.locator('.lf-settings [data-lf-action="visibility"]').click();
        await page.locator('#visibility-mode-modal.active').waitFor();
        await page.evaluate(() => handleAppBack({source:'telegram'}));
        await page.locator('.lf-project-head [data-lf-action="settings"]').click();
        await page.waitForTimeout(80);
        for (const section of ['cooperation','bridge','contracts','flow','campaigns']) {
            if (section === 'campaigns') {
                await page.evaluate(() => window.LFProjectSpace.openSection(71, 'campaigns'));
            } else {
                await page.locator('[data-lf-action="' + section + '"]').first().click();
            }
            await page.locator('#tab-projects[data-lf-management="' + section + '"] .lf-management h3').waitFor();
            if (section === 'cooperation') {
                await page.locator('.lf-management [data-lf-action="mg-language"]').waitFor();
                assert.equal(await page.locator('#tab-projects.lf-legacy').count(), 0);
                await page.locator('.lf-management [data-lf-action="mg-language"]').click();
                await page.locator('.lf-lang-sheet').waitFor();
                assert(await page.locator('.lf-lang-sheet [data-lfe-lang]').count() >= 58);
                await page.locator('.lf-sheet-v5 [data-lfe-close]').click();
                await page.locator('.lf-lang-sheet').waitFor({state:'hidden'});
            }
            if (section === 'bridge') {
                assert.equal(await page.locator('#tab-projects.lf-legacy').count(), 0);
                await page.locator('[data-lf-action="mg-bridge-status"]').click();
                await page.locator('#live-campaign-wallet-modal.active [data-lc-status="active"]').waitFor();
                await page.locator('#live-campaign-wallet-modal').press('Escape');
                await page.locator('#live-campaign-wallet-modal.active').waitFor({state:'hidden'});
            }
            await shot('management-' + section);
            await page.locator('[data-lf-action="exit-detail"]').click();
        }
        await page.locator('[data-lf-tab="results"]').click();
        await page.locator('.lf-results-ws').waitFor();
        await page.locator('[data-lf-tab="overview"]').click();
        await page.locator('[data-lf-action="widgets"]').click();
        await page.locator('[data-lf-widget="pulse"]').uncheck();
        await page.locator('[data-lf-widget="kpis"]').uncheck();
        assert(await page.locator('[data-lf-action="review-queue"]').isVisible());
        await page.locator('[data-lf-action="widgets"]').focus();
        await page.keyboard.press('Escape');
        await row.click({timeout:4000});
        assert.equal(await page.locator('.lf-graph').count(),0);
        await page.locator('[data-lf-action="widgets"]').click();
        await page.locator('[data-lf-action="reset"]').click();
        await page.locator('.lf-graph').waitFor();
        await page.keyboard.press('Escape');
        mode = 'success';
        await page.locator('#pipeline-header .pp-add:visible').click();
        await submit();
        await page.locator('.lf-welcome').waitFor();
        await shot('04-welcome');
        await page.locator('[data-lf-action="continue"]').click();
        await page.locator('.lfo-tour-dock').waitFor();
        assert.equal(await page.locator('.lfo-start-block').count(),0);
        await shot('05-new');
        await page.locator('[data-lfo-tour-pause]').click();
        await page.locator('.lfo-resume-row').waitFor();
        await page.locator('[data-lf-action="switch-project"]').click();
        await page.locator('[data-lf-pick="71"]').click();
        await page.locator('.lf-graph').waitFor();
        assert.match(await page.locator('.lf-kpis').innerText(),/742/);
        await page.locator('[data-lf-action="switch-project"]').click();
        await page.locator('[data-lf-pick="72"]').click();
        assert.equal(await page.locator('.lf-graph').count(),0);
        await page.locator('[data-lf-action="settings"]').click();
        await page.locator('.lf-settings [data-lf-action="intro"]').click();
        await page.locator('[data-lf-action="skip"]').click();
        assert.equal(await page.locator('.lfo-tour-dock').count(),0);
        assert.equal(await page.locator('.lfo-start-block').count(),0);
        await page.evaluate(() => window.LFProjectSpace.back());
        await page.locator('#pipeline-track-expanded [data-phase="live"]').click();
        await row.click();
        await page.evaluate(() => window.LFProjectSpace.back());
        assert.equal(await page.locator('#pipeline-track-expanded [data-phase="live"]').getAttribute('aria-pressed'),'true');
        assert(await page.locator('#project-card-73').isHidden());
        assert.deepEqual(errors,[]);
        console.log('LF-UI-01: empty, launch, pending, activation, navigation, results, widgets and project switch passed.');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
