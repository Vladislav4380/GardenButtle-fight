import { Component, OnDestroy } from '@angular/core';import { ActivatedRoute } from '@angular/router';import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';import { Subscription } from 'rxjs';
@Component({
 standalone:true,
 host:{'[class.own-link]':'ownLink','[class.arena-backdrop]':'arenaBackdrop'},
 template:`@if(src){<iframe [src]="src" title="Игровая сцена" allow="fullscreen; autoplay"></iframe>}`,
 styles:[`
  :host{display:block;height:100%;box-sizing:border-box;padding:0 var(--safe-right,0px) 0 var(--safe-left,0px);background:#050b08}
  :host(.own-link){height:min(100%, var(--visible-h, 100dvh));padding:0!important}
  :host(.own-link) iframe{padding:0!important}
  iframe{display:block;box-sizing:border-box;border:0;width:100%;height:100%;padding-top:var(--safe-top,0px);padding-bottom:var(--safe-bottom);background:#050b08}
  :host(.arena-backdrop){position:relative;isolation:isolate;overflow:hidden;background:var(--gb-arena-backdrop)}
  :host(.arena-backdrop:has(iframe[data-arena-field]))::before{
   content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:var(--gb-field-backdrop);
   transform-origin:var(--arena-camera-origin,0 0);transform:var(--arena-camera-transform,none)
  }
  :host(.arena-backdrop) iframe{background:transparent}
  @media (orientation:landscape) and (max-height:760px){
    :host{padding:0 calc(var(--safe-right,0px) * var(--nr,1)) 0 calc(var(--safe-left,0px) * var(--nl,1))}
    iframe{padding-top:var(--safe-top);padding-bottom:0}
  }
 `],
})
export class CanvasScenePage implements OnDestroy {
 src?:SafeResourceUrl; ownLink=false; arenaBackdrop=false; private sub:Subscription;
 constructor(route: ActivatedRoute, sanitizer: DomSanitizer) {
   const scenes = ['mobile-arena', 'mobile-vertical', 'mobile-horizontal', 'pepper-1v1', 'pepper-3v3', 'treasure', 'tft-6x6', 'garden'];
   this.sub = route.paramMap.subscribe(params => {
     const id = params.get('id') ?? route.snapshot.data['scene'];
     this.ownLink = id === 'garden';
     this.arenaBackdrop = id === 'tft-6x6';
     if (!scenes.includes(id)) {
       this.src = undefined;
       return;
     }
     const pageQuery = new URLSearchParams(location.search);
     const sceneQuery = new URLSearchParams();
     const team = /^\d/.exec(pageQuery.get('team') ?? '');
     const rate = /^\d+/.exec(pageQuery.get('rate') ?? '');
     if (team) sceneQuery.set('team', team[0]);
     if (rate) sceneQuery.set('rate', rate[0]);
     const from = pageQuery.get('from');
     if (from === 'garden' || from === 'arena') sceneQuery.set('from', from);
     if (id === 'tft-6x6' && pageQuery.get('mode') === 'tournament') sceneQuery.set('mode', 'tournament');
     if (pageQuery.get('loop') === 'timer') sceneQuery.set('loop', 'timer');
     if (id === 'garden') {
       const screen = route.snapshot.data['screen'];
       if (screen) sceneQuery.set('screen', screen);
       for (const key of ['tab', 'fertilizer', 'view']) {
         const value = pageQuery.get(key);
         if (value) sceneQuery.set(key, value);
       }
     }
     sceneQuery.set('v', String(Date.now()));
     this.src = sanitizer.bypassSecurityTrustResourceUrl('/scenes/' + id + '/index.html?' + sceneQuery);
   });
 }
 ngOnDestroy(){this.sub.unsubscribe();}
}

