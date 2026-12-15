import {QuickError} from './quick-play.js';
import {json,headers,MIME} from './http-response.js';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {validFeedbackBasic} from './feedback.js';
export async function handleFeedbackViewerRoute({req,res,path,url,viewerEnabled,feedbackAdminToken,feedbackBudget,history,manageAgents,readFeedbackReports}){
 if(path==='/feedback-admin.html'||path==='/feedback-admin'||path.startsWith('/feedback-admin/')){
  if(!viewerEnabled)return json(res,404,{error:'Not found'});
  if(path==='/feedback-admin.html'||path==='/feedback-admin'){
   if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Method not allowed'});
   res.writeHead(302,{...headers,Location:'/feedback-admin/','X-Robots-Tag':'noindex, nofollow'});return res.end();
  }
  const files={'/feedback-admin/':'feedback-admin.html','/feedback-admin/viewer.js':'feedback-admin-client.js'};
  if(!Object.hasOwn(files,path)&&path!=='/feedback-admin/reports'&&path!=='/feedback-admin/agents'&&path!=='/feedback-admin/combat')return json(res,404,{error:'Not found'});
  if(!validFeedbackBasic(req.headers.authorization,feedbackAdminToken)){
   feedbackBudget('auth',60);
   res.writeHead(401,{...headers,'Content-Type':'text/plain; charset=utf-8','WWW-Authenticate':'Basic realm="Rabble Rumble feedback", charset="UTF-8"','X-Robots-Tag':'noindex, nofollow'});return res.end(req.method==='HEAD'?undefined:'Authentication required');
  }
  if(path==='/feedback-admin/combat'){
   if(req.method!=='GET')return json(res,405,{error:'Method not allowed'});
   feedbackBudget('admin',30);return json(res,200,history.combatTelemetry.report());
  }
  if(path==='/feedback-admin/agents'){
   // Basic credentials are ambient in browsers; require a non-simple same-origin write header.
   if(req.method==='POST'&&req.headers['x-rr-admin']!=='1')throw new QuickError(403,'Developer request header required');
   return await manageAgents(req,res);
  }
  if(path==='/feedback-admin/reports'){
   if(req.method!=='GET')return json(res,405,{error:'Method not allowed'});
   return readFeedbackReports(url,res);
  }
  if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Method not allowed'});
  const file=files[path],data=await readFile(new URL('./'+file,import.meta.url));
  res.writeHead(200,{...headers,'Content-Type':MIME[extname(file)],'X-Robots-Tag':'noindex, nofollow','Vary':'Authorization'});
  return res.end(req.method==='HEAD'?undefined:data);
 }
}
