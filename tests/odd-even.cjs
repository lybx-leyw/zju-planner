const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'..');
const exe=process.env.TEST_CHROMIUM||path.join(process.env.LOCALAPPDATA||'','ms-playwright/chromium-1228/chrome-win64/chrome.exe');
const base='https://zdbk.zju.edu.cn/jwglxt/xsxk/zzxkghb_cxZzxkGhb';
const term='2026-2027-2';
const rows={
 ODD101:[{kcdm:'ODD101',t_kcdm:'ODD101',kcmc:'生理心理学模拟',xkkh:`(${term})-ODD101-0000001-1`,xxq:'春夏',skdd:'测试楼 101',xf:'4.0',jsxm:'教师甲',sksj:'周一第6,7,8节<br>周三第6,7,8,9节{单周}',rs:'11/75',yxrs:'3~9',brs:'-1',grs:'-1'}],
 EVEN101:[{kcdm:'EVEN101',t_kcdm:'EVEN101',kcmc:'实验心理学模拟',xkkh:`(${term})-EVEN101-0000001-1`,xxq:'春夏',skdd:'测试楼 102',xf:'4.0',jsxm:'教师乙',sksj:'周一第3,4,5节<br>周三第6,7,8,9节{双周}',rs:'11/75',yxrs:'3~9',brs:'-1',grs:'-1'}]
};
const html=`<!doctype html><meta charset="utf-8"><style>body{font:14px sans-serif;padding:30px}.panel{margin:12px;background:#fff;padding:10px}.kc_head{background:#d9edf7;padding:8px}table{width:100%}td{padding:6px;border-bottom:1px solid #eee}</style><h2>单双周模拟教务页</h2><input type=hidden id=xn value=2026-2027><input type=hidden id=xq value=2><input type=hidden id=current_dl value=xk_1><div id=contentBox>${Object.entries(rows).map(([code,[r]])=>`<div class=panel><div class=kc_head><h3><span class=kcmc>${code} <a>${r.kcmc}</a> <i>4</i> 学分</span></h3><input name=kcdm type=hidden value=${code}><input name=p_xkkh type=hidden value="T(${term})-${code}"></div><table><tbody><tr class=body_tr data-kcdm=${code}><td class=xkkh>${r.xkkh}</td><td class=jsxm><a>${r.jsxm}</a></td><td class=sksj>${r.sksj}</td><td class=rsxx>${r.rs}</td><td class=bxdd>3</td><td class=sydd>9</td><td class=an><button class=xuanke>选课</button></td></tr></tbody></table></div>`).join('')}</div>`;
(async()=>{
 const ctx=await chromium.launchPersistentContext('',{executablePath:fs.existsSync(exe)?exe:chromium.executablePath(),headless:true,args:[`--disable-extensions-except=${dir}`,`--load-extension=${dir}`],viewport:{width:1440,height:940}});
 const errors=[];
 try{
  const page=await ctx.newPage();page.setDefaultTimeout(17000);page.on('pageerror',e=>errors.push(e.message));
  await ctx.route('**/*',route=>{
   const req=route.request(),url=req.url();
   if(url.startsWith('chrome-extension:'))return route.continue();
   if(url.startsWith(base+'Index.html'))return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
   if(url.endsWith('/favicon.ico'))return route.fulfill({status:204});
   if(url===base+'Choosed.html')return route.fulfill({json:[]});
   if(url===base+'JxbList.html')return route.fulfill({json:rows[new URLSearchParams(req.postData()).get('kcdm')]||[]});
   return route.abort();
  });
  await page.goto(base+'Index.html?gnmkdm=N253530');await page.waitForLoadState('networkidle');
  await page.locator('.zbp-add[data-code=ODD101]').click();await page.locator('.zbp-add[data-code=EVEN101]').click();
  const f=page.frameLocator('#zbp-panel');await f.locator('#run:enabled').waitFor();
  await f.locator('#run').click();await f.locator('#list .option').first().waitFor();
  assert.match(await f.locator('#overview').innerText(),/零冲突 · 1 套/);
  assert.equal(await f.locator('.block.clash').count(),0,'odd/even blocks must not be marked as conflicts');
  assert.equal(await f.locator('.alert').count(),0,'there must be no conflict warning');
  const text=await f.locator('#tables').innerText();
  assert.match(text,/单周/);assert.match(text,/双周/);
  assert.ok(!/冲突 ·/.test(text),'calendar must not show 冲突 · for disjoint weeks');
  await f.locator('#week').selectOption('1');
  assert.equal(await f.locator('.block').filter({hasText:'生理心理学模拟'}).count(),2);
  assert.equal(await f.locator('.block').filter({hasText:'实验心理学模拟'}).count(),1);
  await f.locator('#week').selectOption('2');
  assert.equal(await f.locator('.block').filter({hasText:'生理心理学模拟'}).count(),1);
  assert.equal(await f.locator('.block').filter({hasText:'实验心理学模拟'}).count(),2);
  assert.deepEqual(errors,[]);
  console.log('PASS MV3 · 单双周不相交的同类时段不再标为冲突');
 }finally{await ctx.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
