import {open,W,H,col,row} from './world.js?v=discoveries1';

// Each order supplies a destination, never a sequence of steps. Build costs
// back from the rally area once, then steer from the squad's current position.
function neighbors(w,i,visit){
 const x=col(i),y=row(i);
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  if(!dx&&!dy||x+dx<0||x+dx>=W||y+dy<0||y+dy>=H)continue;
  const j=i+dx+dy*W;
  if(!open(w,j))continue;
  if(dx&&dy&&(!open(w,i+dx)||!open(w,i+dy*W)))continue;
  visit(j,dx&&dy?14:10);
 }
}
export function field(w,goal){
 const costs=new Float64Array(W*H).fill(Infinity);
 if(!open(w,goal))return costs;
 const queue=[goal],pending=new Set(queue);
 costs[goal]=0;
 for(const i of queue){
  pending.delete(i);
  neighbors(w,i,(j,step)=>{
   if(costs[j]<=costs[i]+step)return;
   costs[j]=costs[i]+step;
   if(!pending.has(j)){pending.add(j);queue.push(j);}
  });
 }
 return costs;
}
export function steer(w,costs,i,goal){
 let best=i,score=Infinity,tie=Infinity;
 neighbors(w,i,(j,step)=>{
  const value=costs[j]+step;
  const distance=(col(j)-col(goal))**2+(row(j)-row(goal))**2;
  if(costs[j]<costs[i]&&(value<score||value===score&&distance<tie)){
   best=j;score=value;tie=distance;
  }
 });
 return best;
}
