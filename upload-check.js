(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const form=$('upload-form'), result=$('upload-results');
  const match=(bytes,offset,signature)=>signature.every((byte,i)=>bytes[offset+i]===byte);
  const detect=bytes=>{
    if(match(bytes,0,[0xff,0xd8,0xff]))return 'JPEG';
    if(match(bytes,0,[137,80,78,71,13,10,26,10]))return 'PNG';
    if(match(bytes,0,[82,73,70,70])&&match(bytes,8,[87,69,66,80]))return 'WebP';
    if(match(bytes,0,[37,80,68,70,45]))return 'PDF';
    return '';
  };
  const extension={JPEG:/\.jpe?g$/i,PNG:/\.png$/i,WebP:/\.webp$/i,PDF:/\.pdf$/i};
  const number=(id,label,max)=>{
    const field=$(id);if(field.validity.badInput)throw Error(label+' must be a whole positive number.');
    if(field.value==='')return null;
    const n=Number(field.value);
    if(!Number.isInteger(n)||n<1||n>max)throw Error(label+' must be a whole number from 1 to '+max.toLocaleString()+'.');
    return n;
  };
  let running=false;
  function say(message){
    result.hidden=false;result.replaceChildren();const p=document.createElement('p');p.textContent=message;result.append(p);
  }
  function render(file,checks,notes,format){
    result.hidden=false;result.replaceChildren();
    const heading=document.createElement('h3');
    const passed=checks.every(c=>c.ok);
    heading.textContent=passed?'All selected checks passed':'Some checks need attention';
    heading.className=passed?'check-pass':'check-fail';
    const name=document.createElement('p');name.className='check-filename';name.textContent=file.name;
    const list=document.createElement('ul');
    for(const check of checks){
      const item=document.createElement('li'), status=document.createElement('strong');
      status.className=check.ok?'check-pass':'check-fail';
      status.textContent=check.ok?'Pass: ':'Review: ';
      item.append(status,document.createTextNode(check.text));list.append(item);
    }
    result.append(heading,name,list);
    for(const note of notes){const p=document.createElement('p');p.className='upload-note';p.textContent=note;result.append(p);}
    if(!passed&&format){
      const links=document.createElement('p');links.className='check-links';
      const targets=format==='PDF'?[['/compress-pdf','Compress an image-heavy PDF'],['/split-pdf','Extract selected PDF pages']]:[['/image-compressor','Compress photo'],['/image-resizer','Resize photo'],['/image-converter','Convert format']];
      for(const [href,label] of targets){const a=document.createElement('a');a.href=href;a.textContent=label;links.append(a);}
      result.append(links);
    }
  }
  async function check(file){
    if(running)return;running=true;
    const controls=[...form.querySelectorAll('input,select,button')];
    try{
      if(!file)throw Error('Choose a file or try the sample first.');
      const limit=number('upload-limit','Maximum size',1000000), width=number('upload-width','Required width',100000), height=number('upload-height','Required height',100000),required=$('upload-format').value;
      controls.forEach(control=>{control.disabled=true;});
      const format=detect(new Uint8Array(await file.slice(0,16).arrayBuffer()));
      const checks=[],notes=[];
      checks.push({ok:!!format,text:format?format+' signature detected.':'File signature is not one of JPEG, PNG, WebP or PDF.'});
      if(format)checks.push({ok:extension[format].test(file.name),text:'Filename extension '+(extension[format].test(file.name)?'matches':'does not match')+' the detected '+format+' format.'});
      checks.push({ok:file.size>0&&(!limit||file.size<=limit*1000),text:file.size.toLocaleString()+' bytes ('+(file.size/1000).toFixed(2)+' KB)'+(limit?' — maximum '+limit.toLocaleString()+' KB.':'. No maximum specified.')});
      if(required)checks.push({ok:format===required,text:'Required '+required+'; detected '+(format||'unknown format')+'.'});
      if(format&&format!=='PDF'){
        if(file.size>30*1000*1000){checks.push({ok:false,text:'Image exceeds the 30 MB local decoding limit. Try a smaller file.'});}
        else{
          let bitmap;
          try{
            bitmap=await createImageBitmap(file);
            const w=bitmap.width,h=bitmap.height;
            checks.push({ok:(!width||w===width)&&(!height||h===height),text:w+' × '+h+' px'+(width||height?' — required '+(width||'any width')+' × '+(height||'any height')+' px.':'. No exact dimensions specified.')});
          }catch{checks.push({ok:false,text:'The image could not be decoded. It may be damaged or unsupported.'});}
          finally{bitmap?.close();}
        }
      }else if(width||height){checks.push({ok:false,text:'Pixel dimensions apply only to images; they cannot be checked for this file.'});}
      if(format==='PDF')notes.push('PDF signature and size checked only. Open the document separately to confirm page count, readability, signatures and contents.');
      notes.push('Only the rules you entered were checked. Review the destination’s other requirements before uploading.');
      render(file,checks,notes,format);
    }catch(e){say(e.message||'Unable to check this file.');}
    finally{running=false;controls.forEach(control=>{control.disabled=false;});}
  }
  form.addEventListener('submit',e=>{e.preventDefault();check($('upload-file').files[0]);});
  $('upload-sample').addEventListener('click',async()=>{
    if(running)return;
    // A generated demonstration, not a real user document or a claim about a third-party portal.
    const c=document.createElement('canvas');c.width=600;c.height=450;
    const ctx=c.getContext('2d');ctx.fillStyle='#e2f4e9';ctx.fillRect(0,0,600,450);ctx.fillStyle='#16483f';ctx.font='bold 24px system-ui';ctx.fillText('SmartTools Hub sample',36,60);
    const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
    if(!blob){say('Sample could not be created. Choose your own file.');return;}
    $('upload-file').value='';$('upload-limit').value='200';$('upload-format').value='PNG';$('upload-width').value='600';$('upload-height').value='450';
    check(new File([blob],'sample-600x450.png',{type:'image/png'}));
  });
  form.addEventListener('input',()=>{if(!running){result.hidden=true;result.replaceChildren();}});
})();
