const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('C:/Users/moska/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const browser=await chromium.launch({headless:true,channel:'chrome'});try{
 for(const lang of ['ru','en'])for(const width of [360,390,430]){
  const page=await browser.newPage({viewport:{width,height:1100}});
  await page.setContent('<div id="earn-bust-modal"><div class="modal-content"><h3></h3><p id="t-earnDesc"></p><button id="t-earnClose"></button></div></div>');
  const root=path.resolve(__dirname,'..'),index=fs.readFileSync(path.join(root,'index.html'),'utf8');
  for(const match of index.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="\.\/([^"?]+)/g)){
   const file=path.join(root,match[1]);if(fs.existsSync(file))await page.addStyleTag({path:file});
  }
  await page.addStyleTag({content:'body{background:#101722;color:#edf2fb;padding:12px}'});
  await page.addScriptTag({path:path.resolve(__dirname,'../i18n/'+lang+'.js')});
  await page.evaluate(lang=>{window.lang=lang;window.t=(k,v)=>{let s=(lang==='ru'?window.I18NRU:window.I18NEN)[k]||k;for(const [key,val] of Object.entries(v||{}))s=s.replace('{'+key+'}',val);return s};window.visibilityStats={balance_bust:0};window.getTelegramInitDataRaw=()=>'';window.fetch=()=>Promise.reject(Error('offline'));
   window.escapeHTML=value=>{const span=document.createElement('span');span.textContent=value;return span.innerHTML;};
   window.topupLinks=[];window.Telegram={WebApp:{openTelegramLink:url=>topupLinks.push(['telegram',url]),openLink:url=>topupLinks.push(['browser',url])}};
  },lang);
  await page.addScriptTag({path:path.resolve(__dirname,'../js/guaranteed-stars.js')});
  await page.addScriptTag({path:path.resolve(__dirname,'../js/profile-reputation.js')});
  await page.evaluate(()=>ProfileReputation.mountWallet());
  await page.locator('[data-wallet-tab=topup]').click();
  assert.equal(await page.locator('.wallet-pack').count(),8);
  assert.equal(await page.locator('[data-wallet-pack=p1000]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('.wallet-pay-copy strong').innerText(),lang==='ru'?'Оплатить':'Pay');
  assert.match(await page.locator('.wallet-stars-hint').innerText(),/Telegram Stars/);
  assert.equal(await page.locator('.wallet-pay-arrow').count(),0);
  assert.equal(await page.locator('#wallet-custom-amount,#wallet-gtw-methods-mount').count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  for(const node of await page.locator('.wallet-pack strong').all())assert.equal(await node.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  for(const node of await page.locator('.wallet-pack').all())assert.equal(await node.evaluate(el=>{const b=el.querySelector('em'),v=el.querySelector('strong');if(!b)return true;const x=b.getBoundingClientRect(),y=v.getBoundingClientRect();return x.left>=y.right-1;}),true);
  for(const node of await page.locator('.wallet-pay-copy strong,.wallet-pay-copy small').all())assert.equal(await node.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  const hint = page.locator('[data-wallet-pay] + details.stars-topup-help');
  assert.equal(await hint.getAttribute('open'), null);
  assert.match(await hint.locator('summary').innerText(), lang === 'ru' ? /без наценки сторов/ : /without store fees/);
  await hint.locator('summary').click();
  assert(await hint.locator('p').isVisible());
  assert(await hint.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await hint.getByText('@PremiumBot').click();
  await hint.getByText('fragment.com').click();
  assert.deepEqual(await page.evaluate(() => topupLinks), [['telegram','https://t.me/PremiumBot'], ['browser','https://fragment.com/stars/buy']]);
  const out=process.env.STARS_TEST_ARTIFACTS||path.resolve(__dirname,'../test-artifacts/wallet-stars');fs.mkdirSync(out,{recursive:true});
  await page.locator('#wallet-panel-topup').screenshot({path:path.join(out,`${lang}-${width}.png`)});
  await page.locator('[data-wallet-pack=p2500]').click();assert.match(await page.locator('[data-wallet-pay]').innerText(),/2[\s\u00a0,]*500/);
  assert(await hint.locator('p').isVisible());
  await page.close();
 } console.log('Wallet Stars: RU/EN 360/390/430, eight packages and selection passed');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
