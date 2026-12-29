import handler from '../api/lobby.js';
import {strict as assert} from 'node:assert';
function call(body){
  return new Promise((resolve,reject)=>handler({method:body?'POST':'GET',headers:{},body},{
    statusCode:200,setHeader(){},end(data){
      if(this.statusCode>=400)reject(Error(this.statusCode+' '+JSON.parse(data).error));
      else resolve(JSON.parse(data));
    }
  }).catch(reject));
}
const {room,token}=await call({action:'create',slot:1,trackIndex:31,capacity:3,name:'Teste de integração',pingMs:30});
const auth={id:room.id,token};
try{
  const list=await call();
  const info=list.rooms.find(r=>r.id===room.id);
  assert.equal(info.capacity,3);
  assert.equal(info.owner,undefined);
  const answer=await call({...auth,action:'sync',connected:[],start:true});
  assert.equal(answer.room.started,true);
  console.log('Sala criada, listada e iniciada.');
}finally{await call({...auth,action:'leave'})}
assert(!(await call()).rooms.some(r=>r.id===room.id));
console.log('Encerramento da sala confirmado.');