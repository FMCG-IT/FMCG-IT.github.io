const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ts=require('./node_modules/typescript');
const source=fs.readFileSync('src/teams-host.ts','utf8');
const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
function fixture({search='',framed=false,initialize=()=>Promise.resolve(),importFails=false}={}){
 let imports=0,success=0,initialized=0;const links=[],timers=[];let sdkFails=importFails;
 const window={open:(...args)=>links.push(args)};window.parent=framed?{}:window;
 const exports={};const context={exports,Promise,URLSearchParams,Error,location:{origin:'https://fmcg-it.github.io',pathname:'/',search,hash:'#/reports'},window,setTimeout:fn=>{timers.push(fn);return timers.length},clearTimeout:()=>{},require:name=>{assert.equal(name,'@microsoft/teams-js');imports++;if(sdkFails)throw Error('SDK unavailable');return {app:{initialize:()=>{initialized++;return initialize()},notifySuccess:()=>success++,openLink:async url=>links.push([url])}}}};
 vm.runInNewContext(code,context);return {api:exports,links,timers,get imports(){return imports},get success(){return success},get initialized(){return initialized},allowImport(){sdkFails=false}};
}
(async()=>{
 let f=fixture();await f.api.initializeTeams();assert.equal(f.imports,0);assert.equal(f.api.inTeamsHost(),false);
 f=fixture({search:'?teams=1&code=private-code'});await Promise.all([f.api.initializeTeams(),f.api.initializeTeams()]);assert.equal(f.imports,1);assert.equal(f.initialized,1);assert.equal(f.success,1);await f.api.openInBrowser();assert.equal(f.links[0][0],'https://fmcg-it.github.io/#/reports');
 let attempts=0;f=fixture({framed:true,initialize:()=>++attempts===1?Promise.reject(Error('host unavailable')):Promise.resolve()});await assert.rejects(f.api.initializeTeams(),/host unavailable/);await f.api.initializeTeams();assert.equal(f.initialized,2);assert.equal(f.success,1);
 f=fixture({search:'?teams=1',importFails:true});await assert.rejects(f.api.initializeTeams(),/SDK unavailable/);f.allowImport();await f.api.initializeTeams();assert.equal(f.success,1);
 f=fixture({search:'?teams=1',initialize:()=>new Promise(()=>{})});const pending=f.api.initializeTeams();f.timers[0]();await assert.rejects(pending,/Could not connect/);await f.api.openInBrowser();assert.equal(f.links[0][0],'https://fmcg-it.github.io/#/reports');assert.equal(f.links[0][2],'noopener,noreferrer');
 console.log('PASS ordinary browser does not load SDK; Teams handshake and deduplication; failed host/SDK retry; bounded startup; safe browser fallback');
})().catch(e=>{console.error(e);process.exitCode=1});
