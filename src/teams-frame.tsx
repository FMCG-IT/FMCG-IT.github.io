import {useEffect,useState} from 'react';
import {browserUrl,initializeTeams,inTeamsHost,openInBrowser,type HostState} from './teams-host';
export default function TeamsFrame(){
 const [state,setState]=useState<HostState>(()=>inTeamsHost()?'connecting':'browser');
 const [attempt,setAttempt]=useState(0),[linkError,setLinkError]=useState(false);
 useEffect(()=>{
  if(!inTeamsHost())return;
  let active=true;setState('connecting');
  void initializeTeams().then(()=>{if(active)setState('ready');}).catch(()=>{if(active)setState('unavailable');});
  return()=>{active=false;};
 },[attempt]);
 if(state==='browser')return null;
 return <aside className="teams-host-bar" aria-label="Teams app">
  <span role="status">{state==='connecting'?'Connecting to Teams…':state==='unavailable'?'Teams connection unavailable. You can continue in your browser.':'IT Desk in Teams'}</span>
  <div>{state==='unavailable'&&<button type="button" className="text-button" onClick={()=>setAttempt(value=>value+1)}>Retry</button>}
  <a className="text-button" href={browserUrl()} target="_blank" rel="noreferrer" onClick={event=>{if(state!=='ready')return;event.preventDefault();setLinkError(false);void openInBrowser().catch(()=>setLinkError(true));}}>Open in browser</a></div>
  {linkError&&<span role="alert">Could not open your browser. <a href={browserUrl()} target="_blank" rel="noreferrer">Open IT Desk</a></span>}
 </aside>;
}
