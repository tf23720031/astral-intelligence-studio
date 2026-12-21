// Desktop wrapper: runs the existing localhost service and keeps it alive in tray.
// No Node access, preload bridge, arbitrary IPC, or external navigation in renderer.
const {app,BrowserWindow,Tray,Menu,nativeImage,dialog,Notification,utilityProcess}=require('electron')
const path=require('node:path')
const {existsSync}=require('node:fs')
const ROOT=path.resolve(__dirname,'..'), URL='http://127.0.0.1:7820'
let win,tray,child,quitting=false,restarting=false,notified=new Set(),poll
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const startOptions={path:process.execPath,args:['"'+__dirname+'"','--hidden'],name:'Astral Intelligence Studio'}
if(!app.requestSingleInstanceLock())app.quit()
else{
  app.on('second-instance',()=>show())
  app.whenReady().then(async()=>{
    app.setAppUserModelId('Astral.Intelligence.Studio')
    const icon=nativeImage.createFromPath(path.join(__dirname,'icon.png'))
    tray=new Tray(icon.resize({width:32,height:32}));tray.setToolTip('Astral Intelligence Studio');tray.on('click',show)
    menu()
    if(!existsSync(path.join(ROOT,'dist','index.html'))){dialog.showErrorBox('尚未完成建置','請先執行 npm run build，或使用 start-studio.cmd。');quitting=true;app.quit();return}
    await launch()
    if(!process.argv.includes('--hidden'))show()
    poll=setInterval(notice,15000)
  })
}
function menu(){
  if(!tray)return
  const options=[{label:'開啟工作站',click:show},{label:'重新啟動背景服務',click:()=>void restart()}]
  if(process.platform==='win32')options.push({label:'登入 Windows 時自動啟動',type:'checkbox',checked:app.getLoginItemSettings(startOptions).openAtLogin,click:item=>{app.setLoginItemSettings({...startOptions,openAtLogin:item.checked});menu()}})
  options.push({type:'separator'},{label:'結束工作站與背景任務',click:()=>app.quit()})
  tray.setContextMenu(Menu.buildFromTemplate(options))
}
async function health(){try{const r=await fetch(URL+'/api/bridge/health',{signal:AbortSignal.timeout(1500)});return r.ok?await r.json():null}catch{return null}}
async function launch(){
  if(await health()){dialog.showErrorBox('Bridge 已在執行','請先關閉原先 PowerShell 的 Bridge，再從系統匣重新啟動服務。');return false}
  child=utilityProcess.fork(path.join(ROOT,'bridge','server.mjs'),[],{cwd:ROOT,env:{...process.env,ASTRAL_SERVE_UI:'1',ASTRAL_BRIDGE_PORT:'7820'},stdio:'ignore'})
  child.on('exit',()=>{child=null;if(!quitting&&!restarting){tray?.setToolTip('Astral · 背景服務中斷');if(Notification.isSupported())new Notification({title:'Astral',body:'背景服務已停止。請由系統匣重新啟動。'}).show()}})
  for(let i=0;i<30;i++){if((await health())?.version===3){tray?.setToolTip('Astral · 背景服務運行中');return true}await wait(500)}
  dialog.showErrorBox('啟動失敗','請檢查 7820 連接埠與本機資料；可先使用 npm run bridge 查看錯誤。');return false
}
async function stop(){if(!child)return;const c=child;c.postMessage('shutdown');for(let i=0;i<28&&child===c;i++)await wait(250);if(child===c){c.kill();child=null}}
async function restart(){if(restarting||quitting)return;restarting=true;await stop();const ok=await launch();restarting=false;if(ok&&win)win.loadURL(URL)}
function show(){
  if(!app.isReady()||quitting)return
  if(win){win.show();win.focus();return}
  win=new BrowserWindow({width:1500,height:950,minWidth:850,minHeight:600,backgroundColor:'#191921',webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}})
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',(event,target)=>{try{if(new URL(target).origin!==URL)event.preventDefault()}catch{event.preventDefault()}})
  win.webContents.session.setPermissionRequestHandler((_web,_permission,callback)=>callback(false))
  win.on('close',e=>{if(!quitting){e.preventDefault();win.hide()}})
  win.on('closed',()=>{win=null})
  win.loadURL(URL).catch(()=>{})
}
async function notice(){
  try{const a=await fetch(URL+'/api/bridge/chat/session',{signal:AbortSignal.timeout(3000)});const {token}=await a.json();const r=await fetch(URL+'/api/bridge/studio',{headers:{'X-Astral-Chat-Token':token},signal:AbortSignal.timeout(5000)});const d=await r.json()
    for(const n of (d.notifications??[]).slice(0,30).reverse())if(!notified.has(n.id)){notified.add(n.id);if(Notification.isSupported())new Notification({title:n.title,body:n.body}).show()}
    if(notified.size>500)notified=new Set([...notified].slice(-100))
  }catch{}
}
app.on('window-all-closed',()=>{})
app.on('before-quit',e=>{if(quitting)return;e.preventDefault();quitting=true;clearInterval(poll);void stop().finally(()=>app.quit())})
