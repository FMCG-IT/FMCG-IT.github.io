type TeamsApp={initialize:()=>Promise<void>;notifySuccess:()=>void;openLink:(url:string)=>Promise<void>};
export type HostState='browser'|'connecting'|'ready'|'unavailable';
export const inTeamsHost=()=>new URLSearchParams(location.search).get('teams')==='1'||window.parent!==window;
let pending:Promise<void>|undefined;
let sdkLoading:Promise<void>|undefined;
let hostReady=false;
let teamsApp:TeamsApp|undefined;

function loadSdk(){
 if(teamsApp)return Promise.resolve();
 if(sdkLoading)return sdkLoading;
 sdkLoading=import('@microsoft/teams-js').then(sdk=>{teamsApp=sdk.app;}).catch(error=>{sdkLoading=undefined;throw error;});
 return sdkLoading;
}
export function initializeTeams():Promise<void>{
 if(!inTeamsHost())return Promise.resolve();
 if(pending)return pending;
 const attempt=(async()=>{await loadSdk();await teamsApp!.initialize();teamsApp!.notifySuccess();hostReady=true;})();
 pending=new Promise<void>((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error('Could not connect to Teams.')),10000);
  attempt.then(()=>{clearTimeout(timer);resolve();},error=>{clearTimeout(timer);reject(error);});
 }).catch(error=>{pending=undefined;throw error;});
 return pending;
}
export function browserUrl(){
 // Never forward authentication query parameters or session tokens to a new tab.
 return location.origin+location.pathname+location.hash;
}
export async function openInBrowser(){
 if(hostReady&&teamsApp){await teamsApp.openLink(browserUrl());return;}
 window.open(browserUrl(),'_blank','noopener,noreferrer');
}
