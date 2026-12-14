// Battle 6×6 with TFT rules: hex placement, hex movement, targets, mana, assassin run, battle end (node tools/test-tft-battle.cjs).
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=process.argv[2]||require('node:path').resolve(__dirname,'..');
const runtime=root+'/src/assets/shared/runtime/';
const code=fs.readFileSync(runtime+'tft-hero-data.js','utf8')+'\n'+fs.readFileSync(runtime+'tft-battle.js','utf8');
function context(globals = {}){
 const ctx=vm.createContext({console,Math,performance:{now:()=>0},characterProfiles:{},document:{querySelector:()=>null},...globals});
 vm.runInContext(code,ctx);return code2=>vm.runInContext(code2,ctx);
}
// Only the listed units are alive, each on the given hex.
const setup=(units)=>`newBattle(false);for(const f of F)f.hp=0;${units.map(([name,i,ch,col,row])=>`globalThis.${name}=F[${i}];${name}.character='${ch}';${name}.stats={...TFT_SPECS.${ch}};${name}.hp=${name}.max=TFT_SPECS.${ch}.max;${name}.mana=0;placeOnHex(${name},${col},${row});`).join('')}running=battleStarted=true;`;
{
 const run=context();
 run('newBattle(false)');
 assert.equal(run('F.length'),12);
 assert(run('F.filter(f=>f.team===0).every(f=>ownRows(0).includes(f.row))&&F.filter(f=>f.team===1).every(f=>ownRows(1).includes(f.row))'),'each team starts on its own half');
 assert.equal(run('new Set(F.map(f=>f.col+":"+f.row)).size'),12,'one unit per hex');
 assert.equal(run('hexDist({col:3,row:4},{col:3,row:3})'),1);assert.equal(run('hexDist({col:0,row:0},{col:0,row:7})'),7);
 assert(run('neighbors(3,4).every(n=>hexDist(n,{col:3,row:4})===1)&&neighbors(3,4).length===6'),'six neighbours at distance 1');
 run("setLineupSlot(0,'carrot')");assert.equal(run('F[0].character'),'carrot');
 console.log('PASS: hex placement, hex distance, lineup slots');
}
{
 const run=context();
 assert(run(`(() => {
   const front = { x: 10, y: 80, width: 45, height: 15 };
   const middle = { x: 15, y: 75, width: 45, height: 15 };
   const rear = { x: 20, y: 62, width: 45, height: 15 };
   const distant = { x: 75, y: 75, width: 45, height: 15 };
   stackCombatLabels([rear, middle, front, distant]);
   return front.y === 80 && middle.y === 62 && rear.y === 44 && distant.y === 75;
 })()`), 'overlapping combat plates stack while a separate plate stays above its own fighter');
 assert(run(`(() => {
   const health = { x: 10, y: 80, width: 40, height: 11 };
   const firstHit = { x: 12, y: 76, width: 20, height: 18 };
   const secondHit = { x: 16, y: 75, width: 24, height: 18 };
   const labels = stackCombatLabels([firstHit, secondHit], [health]);
   return labels.length === 2 && health.y === 80 && firstHit.y === 59 && secondHit.y === 38;
 })()`), 'damage labels move above reserved health bars without moving them or hiding other hits');
 console.log('PASS: combat indicators and damage labels stay clear in a cluster');
}
for(let i=0;i<20;i++){
 const run=context();
 run('newBattle(false);startBattle();globalThis.clash=0;for(let k=0;k<60*(BATTLE_TIME+1)&&running;k++){step(1/60);const live=F.filter(f=>f.hp>0);if(new Set(live.map(f=>f.col+":"+f.row)).size!==live.length)clash++}');
 assert(run('!!result'),'battle '+i+' must end');
 assert.equal(run('clash'),0,'two units never share a hex');
 assert(run('F.every(f=>onBoard(f.col,f.row))'),'units stay on the board');
}
console.log('PASS: 20 random 6×6 battles end, never two units in one hex');
for(let i=0;i<10;i++){
 const run=context();
 run('setBoard(6,6);newBattle(false);startBattle();globalThis.clash=0;for(let k=0;k<60*(BATTLE_TIME+1)&&running;k++){step(1/60);const live=F.filter(f=>f.hp>0);if(new Set(live.map(f=>f.col+":"+f.row)).size!==live.length)clash++}');
 assert(run('!!result')&&run('clash')===0,'the phone board (6 × 6 per side) plays the same way');
}
console.log('PASS: phone board 6 × 6 per side');
{
 const run=context();
 run(setup([['t',0,'tomato',3,6],['a',6,'tomato',3,1],['b',7,'tomato',0,0]]));
 run('step(1/60)');
 assert(run('t.target===a'),'a unit takes the closest enemy');
 run('a.stun=b.stun=100;globalThis.from=t.row;for(let k=0;k<60;k++)step(1/60)');
 assert(run('t.row<from'),'it steps hex by hex toward the target');
 run(setup([['p',0,'pepper',3,6],['a',6,'tomato',3,2],['b',7,'tomato',6,3]]));
 run('for(let k=0;k<90;k++)step(1/60)');
 assert(run('p.col===3&&p.row===6&&p.target===a'),'a pepper with range 4 shoots from where it stands');
 run('a.hp=0;step(1/60)');
 assert(run('p.target===b'),'when the target dies it takes the closest enemy');
 console.log('PASS: closest target, hex steps, ranged units stand, retarget on death');
}
{
 const run=context();
 run(setup([['t',0,'tomato',3,6],['p',1,'pepper',0,6],['w',2,'walnut',3,5],['a',6,'tomato',3,3],['b',7,'tomato',3,2],['c',8,'tomato',5,2]]));
 assert(run(`(() => {
   const preview = placementCoverage(t, {col:3,row:4});
   const swap = placementCoverage(t, w);
   return preview.shield.length === 1 && preview.shield[0] === w &&
     placementCoverage(t, {col:0,row:7}).shield[0] === p &&
     swap.swap === w && swap.shield.length === 1 && hexDist(swap.shield[0], t) === 0 &&
     t.row === 6 && w.row === 5;
 })()`),'shield marks occupied ally cells and uses the swapped ally’s destination without moving either fighter');
 assert(run(`(() => {
   const origin = {col:3,row:4};
   t.character = "peach";
   const peach = placementCoverage(t, origin);
   t.character = "cabbage";
   const cabbage = placementCoverage(t, origin);
   return peach.heal.length === 1 && peach.heal[0] === w && !peach.shield &&
     cabbage.affectedFoes.length === 1 && cabbage.affectedFoes[0] === a;
 })()`),'healing and control mark the allies and enemies actually in reach');
 assert(run(`(() => {
   const preview = placementCoverage(p, {col:3,row:4});
   return preview.target === a && preview.attackable.includes(c) && preview.splash.target === a &&
     preview.affectedFoes.includes(b) && !preview.affectedFoes.includes(c) &&
     !placementCoverage(p, {col:0,row:7}).splash;
 })()`),'the fireball splashes around the nearest in-range enemy and needs a target');
 run(setup([['o',0,'onion',3,6],['a',6,'tomato',3,3],['b',7,'tomato',3,2],['c',8,'tomato',5,2],['d',9,'tomato',0,0]]));
 assert(run(`(() => {
   const preview = placementCoverage(o, {col:3,row:4});
   return preview.target === a && preview.affectedFoes.length === 3 &&
     [a,b,c].every(foe => preview.affectedFoes.includes(foe));
 })()`),'the volley marks exactly the main target and its two closest enemies');
 run(setup([['carrot',0,'carrot',3,6],['front',6,'tomato',3,3],['back',7,'pepper',3,0]]));
 assert(run(`(() => {
   const origin = {col:3,row:4};
   const preview = placementCoverage(carrot, origin);
   if (!preview.landing || carrot.row !== 6) return false;
   placeOnHex(carrot, origin.col, origin.row);
   startHunt(carrot);
   return preview.attackable.includes(preview.target) && hexDist(preview.landing, carrot) === 0 &&
     preview.target === carrot.target && hexDist(preview.landing, preview.target) === 1;
 })()`),'the carrot previews the actual opening jump and attacks from the landing cell');
 run(setup([['f',0,'potato',3,6],['front',1,'tomato',3,5],['enemy',6,'tomato',3,2]]));
 assert(run(`(() => {
   const origin = {col:3,row:6};
   const preview = placementCoverage(f, origin);
   return preview.target === enemy && preview.attackable.length === 0 &&
     preview.path.length > 1 && preview.path.every(cell => hexDist(cell, front) > 0) &&
     hexDist(preview.path[0], routeTo(f, enemy)) === 0 &&
     hexDist(preview.path.at(-1), enemy) === f.stats.range;
 })()`),'the melee preview follows the combat route around allies to the first attack cell');
 console.log('PASS: drag coverage follows the proposed cell and targeted abilities follow the combat rules');
}
{
 const run=context();
 assert(run(`(() => {
   const touch = {x:40, y:60, moved:false};
   const jitter = {x:44, y:64};
   const atThreshold = {x:48, y:60};
   const pastThreshold = {x:49, y:60};
   return !placementPointerMoved(touch, jitter) && !placementPointerMoved(touch, atThreshold) &&
     placementPointerMoved(touch, pastThreshold) && placementPointerMoved({...touch, moved:true}, touch);
 })()`),'touch jitter remains a tap and a recognized drag stays a drag after returning to its start');
 console.log('PASS: tap and drag are distinct gestures');
}
{
 const run=context();
 assert(run(`(() => {
   const camera = {scale:1, x:0, y:0};
   const contacts = new Map([[1, {x:150,y:150}], [2, {x:250,y:150}]]);
   const start = touchSpread(contacts);
   const anchor = arenaViewPoint(camera, start.center);
   contacts.set(1, {x:140,y:170});
   contacts.set(2, {x:340,y:170});
   const moved = touchSpread(contacts);
   positionArenaCamera(camera, moved.distance / start.distance, anchor, moved.center, 800, 400);
   const projected = arenaScreenPoint(camera, anchor);
   if (camera.scale !== 2 || projected.x !== moved.center.x || projected.y !== moved.center.y) return false;
   const picked = arenaViewPoint(camera, projected);
   if (picked.x !== anchor.x || picked.y !== anchor.y) return false;
   positionArenaCamera(camera, 10, anchor, {x:2000,y:-2000}, 800, 400);
   if (camera.scale !== MAX_ARENA_ZOOM || camera.x !== 0 || camera.y !== 400 * (1 - MAX_ARENA_ZOOM)) return false;
   positionArenaCamera(camera, 0.5, anchor, moved.center, 800, 400);
   return camera.scale === 1 && camera.x === 0 && camera.y === 0;
 })()`),'zoom keeps the point between the fingers anchored and clamps the pan and scale');
 console.log('PASS: arena pinch anchor, inverse hit testing and camera bounds');
}
{
 const run=context();
 run(setup([['p',0,'pepper',3,6],['a',6,'tomato',3,3]]));
 run('p.cool=0;step(1/60)');
 assert.equal(run('p.mana'),10,'each attack gives 10 mana');
 run('p.mana=p.stats.mana;p.cool=0;p.cast=0;p.pending=null;step(1/60)');
 assert(run('p.mana===0&&p.pending&&p.pending.big'),'full mana casts the ability and resets mana');
 run('globalThis.m0=a.mana;hurt(a,100,p)');
 assert(run('a.mana>m0'),'taking damage gives mana');
 run(setup([['u',0,'cucumber',3,6],['a',6,'tomato',3,5]]));
 run('globalThis.slow=(attack(u,a),u.cool);u.pending=null;castAbility(u,a);u.pending=null;attack(u,a)');
 assert(run('u.rage>0&&Math.abs(u.cool-slow/1.5)<1e-9'),'the cucumber fury makes it attack half as often again');
 console.log('PASS: mana from attacks and damage, ability at full mana');
}
{
 const run=context();
 run(setup([['c',0,'carrot',1,6],['front',6,'tomato',1,3],['back',7,'pepper',5,0]]));
 run('front.cool=back.cool=100;running=battleStarted=false;startBattle()');
 // The back line is 7 hexes away, out of the leap's reach: the assassin lands by the front line instead.
 assert(run('c.target===front&&c.move?.jump&&hexDist(c,front)===1&&hexDist(c,{col:1,row:6})<=JUMP_RANGE'),'the leap is limited: out of reach of the back line it lands by the nearer enemy');
 run(setup([['c',0,'carrot',1,5],['front',6,'tomato',1,3],['back',7,'pepper',2,1]]));
 run('front.cool=back.cool=100;running=battleStarted=false;startBattle()');
 assert(run('c.target===back&&c.move?.jump&&hexDist(c,back)===1'),'within reach it leaps over the front to the farthest enemy');
 run('for(let k=0;k<60;k++)step(1/60)');
 assert(run('!c.move&&!c.lift&&hexDist(c,back)===1&&c.target===back'),'it lands there and fights that enemy');
 // The quarry in a corner, both its neighbours taken: no place to land, so the assassin runs instead.
 run(setup([['c',0,'carrot',6,7],['a',6,'tomato',1,0],['b',7,'tomato',0,1],['back',8,'pepper',0,0]]));
 run('a.cool=b.cool=back.cool=100;running=battleStarted=false;startBattle()');
 assert(run('neighbors(0,0).every(n=>occupied(n.col,n.row,c))?c.hunt===back:c.move?.jump'),'with nowhere to land it runs');
 run('for(let k=0;k<60*4;k++)step(1/60)');
 assert(run('!c.hunt'),'the run ends');
 run(setup([['p',0,'peach',3,7],['t',6,'tomato',3,0]]));
 run('t.cool=100;step(1/60)');
 assert(run('p.move&&p.move.trail==="dust"&&Math.abs(p.move.dur-p.stats.step*0.5)<1e-9'),'the peach sprints to a far target, leaving dust');
 console.log('PASS: assassin leaps up to 4 hexes to the farthest enemy in reach (or runs when there is nowhere to land); the peach sprints');
}
{
 const run=context();
 assert.equal(run("teamTraits(['tomato','tomato','tomato','tomato','tomato','tomato']).guard.tier"),0,'six tomatoes are one guard: no synergy');
 assert.equal(run("teamTraits(['tomato','zucchini','pepper','corn','carrot','beet']).guard.tier"),1,'two different guards switch the guard synergy on');
 assert.equal(run("teamTraits(['tomato','zucchini','pepper','peach']).fruit.tier"),2,'four different fruits reach the second fruit tier');
 assert.equal(run("teamTraits(['corn','walnut']).grain.tier"),1,'corn and walnut switch the grain synergy on');
 run("lineup=['tomato','zucchini','pepper','corn','carrot','beet'];newBattle(false);globalThis.armor0=F[0].stats.armor;globalThis.ad0=F[2].stats.ad;startBattle()");
 assert(run('F[0].stats.armor===armor0+12&&Math.abs(F[2].stats.ad-ad0*SHOOTER_DAMAGE[1])<1e-9'),'synergy bonuses are applied at the start of the battle');
 for(let k=0;k<20;k++)assert(run("Object.values(teamTraits(enemyLineup())).filter(t=>t.tier).length>=3"),'the enemy squad has at least 3 synergies');
 console.log('PASS: synergies count different heroes and apply their bonuses');
}
{
 const run=context();
 run("globalThis.E=['tomato','zucchini','pepper','corn','carrot','beet'];newBattle(false,E);globalThis.spots=F.map(f=>f.col+':'+f.row).join()");
 run("newBattle(true,E)");
 assert.equal(run("F.map(f=>f.col+':'+f.row).join()"),run('spots'),'the next round keeps both sides on their spots');
 console.log('PASS: rounds keep the starting placement');
}
{
 const run=context();
 run("globalThis.roster = rosterOf(['pepper','pepper','carrot','beet','corn','tomato','onion']); globalThis.active = roster.slice(0,6)");
 run('eliminateFallen([{team:0,index:0,hp:0},{team:0,index:1,hp:1}], [active])');
 assert.equal(run('roster[0].eliminated'),true);
 assert.equal(run('roster[1].eliminated'),false);
 assert.equal(run('nextRosterRound(roster, active).length'),6);
 assert.equal(run('nextRosterRound(roster, active).at(-1).hero'),'onion');
 assert.equal(run("selectRosterUnits(roster, active, ['pepper'])[0] === roster[1]"),true);
 assert.throws(() => run("selectRosterUnits(roster, active, ['pepper','pepper'])"),/unavailable/);
 run('eliminateFallen([{team:0,index:2,hp:0}], [active])');
 assert.equal(run('nextRosterRound(roster, active).length'),5);
 console.log('PASS: first fall eliminates one individual, reserves fill vacancies, depleted squads stay short');
}
{
 const run = context();
 run("lineup = ['tomato']; newBattle(false, ['carrot'], 'skirmish'); startBattle();");
 run("elapsed = 19");
 assert.equal(run("overtimeMultiplier()"), 1);
 run("elapsed = 25");
 assert.equal(run("overtimeMultiplier()"), 2);
 run("elapsed = 35");
 assert.equal(run("overtimeMultiplier()"), 4);
 run("elapsed = BATTLE_TIME; F.forEach((fighter) => { fighter.stun = 10; }); step(1 / 60)");
 assert.equal(run("result"), null);
 assert.equal(run("running"), true);
 run("F[1].hp = 0; step(1 / 60)");
 assert.equal(run("result.outcome"), "win");
 run("newBattle(false, ['carrot'], 'tournament'); startBattle(); elapsed = BATTLE_TIME; step(1 / 60)");
 assert.ok(run("result"));
 console.log("PASS: skirmish overtime raises damage and waits for elimination; tournament timer still ends the round");
}
{
 const run = context();
 run("globalThis.rosters = [rosterOf(['pepper']), rosterOf(['carrot'])]");
 assert.equal(run("tournamentOver({ wins: [1,0], round: 1, rosters })"), false);
 assert.equal(run("tournamentOver({ wins: [2,0], round: 2, rosters })"), true);
 assert.equal(run("tournamentOver({ wins: [0,2], round: 2, rosters })"), true);
 assert.equal(run("tournamentOver({ wins: [1,1], round: 2, rosters })"), false);
 assert.equal(run("tournamentOver({ wins: [1,1], round: 3, rosters })"), true);
 run('rosters[1][0].eliminated = true');
 assert.equal(run("tournamentOver({ wins: [1,0], round: 1, rosters })"), true);
 console.log('PASS: tournament ends at two wins, three rounds, or an exhausted roster');
}
{
 const storage = new Map([
  ['garden-barn', JSON.stringify({ pepper: 2, tomato: 10 })],
  ['garden-test-v13', JSON.stringify({ barn: { pepper: 2, tomato: 10 }, gold: 3000 })],
 ]);
 const run = context({
  location: { search: '?from=garden' },
  localStorage: { getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value) },
 });
 for (let game = 0; game < 10; game++) assert.equal(run("gardenSettle(400, 30, true, 'skirmish')"), 400);
 assert.equal(run("gardenSettle(400, 30, true, 'skirmish')"), 0);
 assert.equal(run("gardenSettle(1000, 30, true, 'tournament')"), 1000);
 const saved = JSON.parse(storage.get('garden-test-v13'));
 assert.equal(saved.gold, 8000);
 assert.equal(saved.barn.pepper, 2);
 assert.equal(saved.lvlDone.battles, 12);
 assert.equal(saved.lvlDone.wins, 12);
 assert.deepEqual(saved.lastBattle, { gold: 1000, glory: 30 });
 assert.equal(run("inBarn('pepper')"), 2);
 const tourRoster = JSON.parse(run("JSON.stringify(tournamentRoster(['pepper', 'tomato', 'tomato', 'tomato', 'tomato', 'tomato']))"));
 assert.equal(tourRoster.length, 12);
 assert.equal(tourRoster.filter(unit => unit.hero === 'pepper').length, 2);
 assert.equal(tourRoster[0].hero, 'pepper');
 assert.equal(JSON.parse(storage.get('garden-barn')).pepper, 2);
 console.log('PASS: skirmish cap and tournament reward reach the garden save without changing its roster');
}

{
 const run=context();
 const groups = {
  guard: ['tomato','zucchini','potato','walnut','cabbage','grape','pineapple'],
  fighter: ['carrot','beet','peach','cucumber','banana','cherry','parsley','dill'],
  shooter: ['pepper','corn','onion','eggplant'],
 };
 const winsAgainst = {guard:'fighter',fighter:'shooter',shooter:'guard'};
 assert.deepEqual(Object.values(groups).flat().sort(), JSON.parse(run('JSON.stringify(CHARACTERS.slice().sort())')));
 for (const [attackRole, attackers] of Object.entries(groups)) {
  for (const [targetRole, targets] of Object.entries(groups)) {
   let expected = 1;
   if (winsAgainst[attackRole] === targetRole) expected = 1.1;
   for (const attacker of attackers) for (const target of targets) {
    assert.equal(run(`roleDamageMultiplier({character:'${attacker}'},{character:'${target}'})`), expected, `${attacker} vs ${target}`);
   }
  }
 }
 assert.equal(run("roleDamageMultiplier(null,{character:'beet'})"),1);
 run("lineup=['cabbage'];newBattle(false,['beet']); F[0].stats.armor=0; F[1].stats.armor=0");
 assert.equal(run("let initial=F[1].hp; hurt(F[1],100,F[0]); initial-F[1].hp"),110);
 assert.equal(run("let reverseInitial=F[0].hp; hurt(F[0],100,F[1]); reverseInitial-F[0].hp"),100);
 console.log('PASS: all 361 role matchups and a damage check in both directions');
}

{
 const run = context();
 const roster = JSON.parse(run('JSON.stringify(CHARACTERS)'));
 const sets = JSON.parse(run('JSON.stringify(HERO_COUNTER_TARGETS)'));
 const levelTwo = new Set(['zucchini','parsley','dill','peach','cherry','banana','walnut']);
 const levelThree = new Set(['pineapple','grape']);
 function unlockLevel(hero) {
  if (levelThree.has(hero)) return 3;
  if (levelTwo.has(hero)) return 2;
  return 1;
 }
 assert.deepEqual(Object.keys(sets).sort(), [...roster].sort());
 for (const hero of roster) {
  const targets = sets[hero];
  assert.equal(new Set(targets).size, 3, hero);
  for (const target of targets) {
   assert.notEqual(hero,target);
   assert.ok(roster.includes(target));
   assert.ok(Math.abs(unlockLevel(hero) - unlockLevel(target)) <= 1);
   assert.equal(sets[target].includes(hero),false,'personal advantage is directional');
  }
  assert.deepEqual(JSON.parse(run(`JSON.stringify([...heroVulnerabilities['${hero}'].values()].sort((a,b)=>a-b))`)),[3,5,10],hero);
 }
 run("lineup=['pepper'];newBattle(false,['walnut','corn']); F.forEach(f=>f.stats.armor=0)");
 assert.equal(run("let walnutHP=F[1].hp; hurt(F[1],100,F[0]); walnutHP-F[1].hp"),120);
 assert.equal(run("let pepperHP=F[0].hp; hurt(F[0],100,F[2]); pepperHP-F[0].hp"),105);
 assert.match(run("heroMatchupNotes('pepper')"),/Орех \(\+10%\)/);
 assert.match(run("heroMatchupNotes('pepper')"),/Кукуруза \(\+5%\)/);
 console.log('PASS: personal matchups respect unlock levels and combine with role damage');
}
