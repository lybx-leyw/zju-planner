const assert=require('node:assert/strict');
const test=require('node:test');
require('../solver.js');
const {estimate,weight,solve}=PlannerSolver;
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,`${x} != ${y}`);
const demand={rs:'2/30',yxrs:'4~9'};
const make=(code,day,credit,override,score=8)=>({code,credit,sections:[{xkkh:code,sksj:`周${day}第3,4节`,override,score_avg_trusted:score}]});
const plan=(...courses)=>solve({courses}).plans[0];
test('待定人数、加入自己、已提交志愿不重复计入',()=>{
 near(estimate(demand).value,.2);near(estimate(demand,true).value,2/9);
 near(estimate({...demand,rs:'16/30'}).value,1);
 near(estimate({...demand,rs:'-2/30'}).value,0);
 near(estimate({...demand,yxrs:'0~0'}).value,1);
 assert.equal(estimate({...demand,yxrs:'0~0'},true).value,null);
});
test('分类配额、隐藏数据、无效待定人数不臆测；手填零可覆盖',()=>{
 for(const delta of [{split:true},{masked:true},{yxrs:''},{rs:'0/0'},{yxrs:'9~3'},{rs:'--'},{yxrs:'1~-5'}])assert.equal(estimate({...demand,...delta}).value,null);
 assert.equal(estimate({override:0,masked:true}).value,0);
 assert.equal(estimate({override:100}).value,1);
});
test('冷热三档沿用 MOTIS 的 1/3、2/3 分界，作用在绝对概率上',()=>{
 assert.equal(estimate({...demand,rs:'3/30',yxrs:'0~8'}).heat,'hot');
 assert.equal(estimate({...demand,rs:'3/30',yxrs:'0~8'}).value,1/3);
 assert.equal(estimate({...demand,rs:'4/30'}).heat,'normal');
 assert.equal(estimate({...demand,rs:'6/30'}).heat,'normal');
 assert.equal(estimate({...demand,rs:'6/30',yxrs:'0~8'}).heat,'cold');
 assert.equal(estimate({...demand,rs:'6/30',yxrs:'0~8'}).value,2/3);
 assert.equal(estimate({...demand,rs:'0/30'}).heat,'hot');
 assert.equal(estimate({...demand,rs:'9/30'}).heat,'cold');
 assert.equal(estimate({split:true}).heat,null);
 assert.equal(estimate({override:33}).heat,'hot');
 assert.equal(estimate({override:50}).heat,'normal');
 assert.equal(estimate({override:67}).heat,'cold');
});
test('默认权重等于学分，预期直接替换学分，不重复相乘',()=>{
 const a=make('A','一',4,20,6),b=make('B','二',1,100,10);
 assert.equal(weight(a),4);near(plan(a,b).chance,.36);near(plan(a,b).score,6.8);near(plan(a,b).total,52);
 a.expectation=1;near(plan(a,b).score,8);near(plan(a,b).chance,.6);near(plan(a,b).total,70);
});
test('预期 4:1 时相同跌幅造成 32 分和 8 分损失',()=>{
 const run=(a,b)=>plan(make('A','一',4,a),make('B','二',1,b)).total;
 near(run(100,100),90);near(run(100,100)-run(20,100),32);near(run(100,100)-run(100,20),8);
});
test('提高某课权重后，两套互斥时间组合的排名反转且仍优先无冲突',()=>{
 const a=make('A','一',1,20), b=make('B','二',4,100);
 a.sections.push(make('A2','二',1,100).sections[0]);b.sections.push(make('B2','一',4,20).sections[0]);
 assert.deepEqual(plan(a,b).ids,['A','B']);a.expectation=9;assert.deepEqual(plan(a,b).ids,['A2','B2']);assert.equal(plan(a,b).iou,0);
});
test('缺失概率按整门排除，锁定有效班后恢复；无查老师也能排序',()=>{
 const a=make('A','一',4,20,null), b=make('B','二',1,100,null);
 a.sections.push(make('A2','三',4,undefined,null).sections[0]);
 assert.equal(plan(a,b).chanceWeight,1);assert.equal(plan(a,b).total,100);a.locks=['A'];near(plan(a,b).total,36);
 assert.equal(plan(make('X','三',1,undefined,null)).total,null);
});
test('用户可以调节评分与成功率的取舍；保留精确 Top K',()=>{
 const a=make('A','一',1,20,10);a.sections.push(make('A2','二',1,100,6).sections[0]);
 const b=make('B','二',1,100,8);b.sections.push(make('B2','一',1,100,8).sections[0]);
 const top=share=>solve({courses:[a,b],limit:1,share}).plans[0];
 assert.equal(top(0).ids[0],'A');assert.equal(top(50).ids[0],'A2');assert.equal(top(100).ids[0],'A2');
});
test('三志愿独立兜底与贝叶斯全概率：总概率 1−∏(1−p)，评分按录取概率加权',()=>{
 const course={code:'M',credit:1,sections:[
  {xkkh:'s3',sksj:'周三第5,6节',override:20,score_avg_trusted:3},
  {xkkh:'s2',sksj:'周二第5,6节',override:40,score_avg_trusted:6},
  {xkkh:'s1',sksj:'周一第5,6节',override:50,score_avg_trusted:9}
 ]};
 const result=solve({courses:[course],limit:10,share:50});
 assert.equal(result.count,7);
 const p=result.plans[0];
 assert.deepEqual(p.volunteers,[['s1','s2','s3']]);
 const q=[.5,.5*.4,.5*.6*.2];
 const P=q.reduce((a,b)=>a+b,0);
 const R=(9*q[0]+6*q[1]+3*q[2])/P;
 near(P,.76);near(p.chance,P);near(p.score,R);near(p.total,.5*R*10+.5*P*100);
});
test('最多三个志愿：4 个候选班只组合出 1–3 个志愿，共 14 套集合',()=>{
 const course={code:'M',credit:1,sections:['一','二','三','四'].map((day,i)=>({
  xkkh:'s'+i,sksj:`周${day}第5,6节`,override:50,score_avg_trusted:8
 }))};
 const result=solve({courses:[course],limit:50});
 assert.equal(result.count,14);
 assert.equal(result.plans[0].volunteers[0].length,3);
 assert.ok(result.plans.every(p=>p.volunteers[0].length<=3));
});
test('同门课志愿可时间重叠；跨课程任意两志愿重叠才算冲突',()=>{
 const a={code:'A',credit:1,sections:[
  {xkkh:'a1',sksj:'周一第1,2节',override:50,score_avg_trusted:8},
  {xkkh:'a2',sksj:'周一第1,2节',override:50,score_avg_trusted:8}
 ]};
 const b=make('B','二',1,100,8);
 const result=solve({courses:[a,b],limit:10});
 assert.equal(result.count,3);
 assert.equal(result.plans[0].iou,0);
 const multi=result.plans.find(p=>p.volunteers[0].length===2);
 assert.deepEqual(multi.volunteers[0],['a1','a2']);
 assert.equal(multi.iou,0);
 assert.deepEqual(multi.conflicts,[]);
});
test('不同课程无法零冲突时，最小 IoU 降级方案每门只保留一个志愿',()=>{
 const a={code:'A',credit:1,sections:[
  {xkkh:'a1',sksj:'周一第1,2节',override:50,score_avg_trusted:8},
  {xkkh:'a2',sksj:'周一第1,2节',override:50,score_avg_trusted:7}
 ]};
 const b={code:'B',credit:1,selected:['b1'],sections:[
  {xkkh:'b1',sksj:'周一第1,2节',override:100,score_avg_trusted:8}
 ]};
 const result=solve({courses:[a,b],limit:10});
 assert.equal(result.count,2);
 assert.ok(result.plans.every(p=>p.iou===1));
 assert.ok(result.plans.every(p=>p.volunteers.every(v=>v.length===1)));
 assert.equal(result.plans[0].conflicts.length,1);
 assert.equal(result.plans[0].conflicts[0].pairs.length,1);
});
