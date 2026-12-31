import {execFileSync} from 'node:child_process';
import {readdirSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';

const dir=process.argv[2],out='public/riders';
mkdirSync(out,{recursive:true});
const ff=(args,input)=>execFileSync('ffmpeg',['-loglevel','error','-y',...args],{input,maxBuffer:32*1024*1024});
const w=192,h=256,n=w*h;
function save(data,dest,filter){
 ff(['-f','rawvideo','-pixel_format','rgba','-video_size',w+'x'+h,'-i','pipe:0','-vf',filter,'-frames:v','1','-c:v','libwebp','-quality','95',join(out,dest+'.webp')],data);
}
for(const filename of readdirSync(dir)){
 const m=filename.match(/^(.+)_(full|kart)\.mp4$/i);
 if(!m)continue;
 const id=m[1].normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace('_base','');
 const raw=ff(['-i',join(dir,filename),'-vf','scale=192:256:force_original_aspect_ratio=decrease:flags=area,pad=192:256:(ow-iw)/2:(oh-ih)/2','-f','rawvideo','-pix_fmt','rgba','pipe:1']);
 if(raw.length!==n*4*8)throw Error(filename);
 // Remove only black connected to the edge, retaining black clothes and eyes.
 for(let frame=0;frame<8;frame++){
   const pixels=raw.subarray(frame*n*4,(frame+1)*n*4);
   const stack=[0];
   while(stack.length){
     const i=stack.pop(),p=i*4;
     if(!pixels[p+3]||Math.max(pixels[p],pixels[p+1],pixels[p+2])>13)continue;
     pixels[p+3]=0;
     if(i%w)stack.push(i-1);
     if(i%w<w-1)stack.push(i+1);
     if(i>=w)stack.push(i-w);
     if(i<n-w)stack.push(i+w);
   }
 }
 if(m[2]==='full'){
   save(raw,id,'tile=8x1');
   save(raw,id+'-face','crop=136:136:28:0');
 }
 const kartCrop=['luke_jesus','steve_mc'].includes(id)?'crop=192:210:0:32,pad=210:210:9:0:color=black@0':'crop=192:192:0:32';
 if(m[2]==='kart'||m[1].endsWith('_base'))save(raw.subarray(4*n,8*n),id+'-card',m[2]==='kart'?kartCrop:'crop=160:226:16:15');
}
