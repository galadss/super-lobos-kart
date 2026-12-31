export const baseIds=['rod','clydes','micas','luiz','jeff','ale','gio','zane','vodka'];
// An edition reuses a grid slot and its driver's ability. A fixed kit has
// the same stat budget as the custom kits and cannot be overridden online.
export const editions=[
 [0,'rod_pinga','Rod Pinga','Flecha 7','#9ddafa',[5,2,5,3]],
 [1,'galinha_allen','Galinha Allen','Espiga Express','#81be35',[1,0,3,1]],
 [2,'micas_buu','Micas Buu','Cacau Real','#a55529',[4,4,6,4]],
 [3,'mari_feiticeira','Mari Feiticeira','Cometa Arcano','#127bcc',[3,7,1,8]],
 [5,'ale_natalina','Ale Natalina','Trenó Polar','#d51935',[8,9,4,5]],
 [6,'gio_negro','Gio Negro','Orbe Sombrio','#8424c8',[7,1,2,7]],
 [7,'zane_sabao','Zane Sabão','Espuma Turbo','#ff9fab',[6,8,0,9]],
 [4,'luke_jesus','Luke Jesus','Cedro Celeste','#b66b3f',[2,5,7,6]],
 [8,'steve_mc','Steve MC','Vagonete Turbo','#10c9c1',[9,3,8,2]]
].map(([slot,id,name,kart,color,kit],i)=>({slot,id,name,kart,color,weight:[7,3,10,4,5,9,2,6,8][i],kit:[...kit,i+1],edition:i+1,trophy:[2,6,8,5,0,10,3,4,7][i]}));
export const special=(slot,edition)=>editions.find(e=>e.slot===slot&&e.edition===edition);
export const riderId=(slot,edition)=>special(slot,edition)?.id||baseIds[slot];
