const form=document.getElementById('playtestFeedbackForm');
if(form){
 const category=document.getElementById('playtestFeedbackCategory'),message=document.getElementById('playtestFeedbackMessage'),button=document.getElementById('playtestFeedbackSend'),status=document.getElementById('playtestFeedbackStatus');
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(button.disabled)return;
  const value=message.value.trim();
  if(!value||new TextEncoder().encode(value).length>1500){status.textContent='Enter a shorter feedback message.';return;}
  button.disabled=true;status.textContent='Sending…';
  try{
   const build=(document.getElementById('hudVersion')?.textContent??'').trim().slice(0,64);
   const response=await fetch('./api/feedback',{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({category:category.value,message:value,build:/^[a-zA-Z0-9._-]{0,64}$/.test(build)?build:''}),signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw Error(response.status===429?'Feedback is busy. Please try again shortly.':'Could not send feedback. Try again when connected to the game server.');
   message.value='';status.textContent='Feedback sent. Thank you!';
  }catch(error){status.textContent=error.name==='TimeoutError'?'The request timed out. Please try again.':error.message||'Unable to send feedback.';}
  finally{button.disabled=false;}
 });
}
if(form){
 const panel=document.getElementById('feedbackPanel'),dialog=document.getElementById('reportDialog');
 const content=panel.querySelector('.option-content');
 function openReport(){
  if(dialog.open)return;
  dialog.append(content);dialog.showModal();
 }
 dialog.addEventListener('close',()=>panel.append(content));
 window.addEventListener('open-feedback',openReport);
 if(location.hash==='#feedback'){
  history.replaceState(null,'',location.pathname+location.search);
  openReport();
 }
}
