'use strict';
const {_electron:electron}=require('playwright'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {AppService}=require('../src/services/app-service.cjs');
(async()=>{
 const packaged=!!process.env.AURA_EXECUTABLE;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aura-profile-ui-')),root=path.join(dir,'workspace'),userData=path.join(dir,'private'),output=path.resolve(process.env.AURA_ACCEPTANCE_OUTPUT || path.join(os.tmpdir(),'aura-profile-evidence-'+Date.now()));fs.mkdirSync(root);fs.mkdirSync(output,{recursive:true});
 fs.writeFileSync(path.join(root,'slow.js'),'function slow(){let x=0;for(let i=0;i<30000000;i++)x+=Math.sqrt(i);return x;}console.log(slow());');
 fs.writeFileSync(path.join(root,'slow.py'),'def slow():\n    return sum(i*i for i in range(100000))\nprint(slow())\n');
 const seed=new AppService({userDataDir:userData});await seed.invoke('workspace:open',{path:root});await seed.invoke('settings:update',{theme:'dark',reducedMotion:true});await seed.dispose();let app;
 try{
  app=await electron.launch({executablePath:path.resolve(process.env.AURA_EXECUTABLE||'node_modules/electron/dist/electron.exe'),args:packaged?[]:[path.resolve('.')],env:{...process.env,AURA_TEST_DATA:userData,AURA_HEADLESS:'1'},timeout:60000});const page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  async function tabTo(control) {
    await control.waitFor();
    for(let step=0; step<120; step++){
      if(await control.evaluate(element=>element===document.activeElement)) return;
      await page.keyboard.press('Tab');
    }
    assert.fail(`Tab could not reach ${await control.ariaSnapshot()}`);
  }
  await tabTo(page.locator('#nav-profiling'));
  await page.keyboard.press('Enter');
  const entry=page.getByLabel('Saved entry path',{exact:true});
  await tabTo(entry);
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('slow.js');
  const consent=page.getByRole('checkbox');
  await tabTo(consent);
  await page.keyboard.press('Space');
  assert(await consent.isChecked());
  await tabTo(page.getByRole('button',{name:'Launch approved profile',exact:true}));
  await page.keyboard.press('Enter');
  await page.getByRole('heading',{name:'Hotspots',exact:true}).waitFor({timeout:30000});assert(await page.getByRole('cell',{name:'slow',exact:true}).count()>0);
  await page.getByRole('heading',{name:'Hotspots',exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:path.join(output,'desktop-dark.png')});
  const hotspot=page.getByRole('row').filter({has:page.getByRole('cell',{name:'slow',exact:true})}).first();
  const source=hotspot.getByRole('button',{name:/^slow\.js:\d+$/});
  await tabTo(source);
  await page.keyboard.press('Enter');
  await page.locator('#tabs').getByRole('tab',{name:/slow\.js/,selected:true}).waitFor();
  assert(await page.locator('#editor-host').isVisible());
  const rows=await page.evaluate(()=>window.aura.invoke('profile:list'));assert.equal(rows[0].status,'completed');
  await page.evaluate(()=>window.aura.invoke('settings:update',{theme:'light',reducedMotion:true}));await page.reload();await page.locator('#nav-profiling').click();await page.getByRole('heading',{name:'Hotspots',exact:true}).waitFor();await page.getByRole('heading',{name:'Hotspots',exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:path.join(output,'desktop-light.png')});
  let pythonChecked=false;
  if(process.env.AURASCRIPT_TEST_PYTHON){
    await page.getByLabel('Profiler',{exact:true}).selectOption('python-cpu');
    for(const [label,value] of [
      ['Saved entry path','slow.py'],
      ['Python interpreter',process.env.AURASCRIPT_TEST_PYTHON],
    ]){
      await tabTo(page.getByLabel(label,{exact:true}));
      await page.keyboard.press('ControlOrMeta+A');
      await page.keyboard.insertText(value);
    }
    await tabTo(consent);
    if(!await consent.isChecked()) await page.keyboard.press('Space');
    await tabTo(page.getByRole('button',{name:'Launch approved profile',exact:true}));
    await page.keyboard.press('Enter');
    let pythonProfile;
    for(let attempt=0;attempt<150;attempt++){
      const profiles=await page.evaluate(()=>window.aura.invoke('profile:list'));
      pythonProfile=profiles.find(row=>row.configuration.mode==='python-cpu');
      if(pythonProfile && pythonProfile.status!=='running') break;
      await new Promise(resolve=>setTimeout(resolve,200));
    }
    assert(pythonProfile,'Python profile was not recorded');
    assert.equal(pythonProfile.status,'completed',pythonProfile.error);
    pythonChecked=true;
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(output,'acceptance.json'),JSON.stringify({checkedAt:new Date().toISOString(),packaged,scope:'Electron: Tab traversal, keyboard launch consent and Node CPU profile, keyboard hotspot-to-source navigation, saved run after renderer reload, light/dark captures',pythonChecked,status:rows[0].status,errors},null,2));
 }finally{if(app)await app.close();assert(path.dirname(dir)===os.tmpdir()&&path.basename(dir).startsWith('aura-profile-ui-'));await fs.promises.rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
})().catch(e=>{console.error(e);process.exitCode=1;});
