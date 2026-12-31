import './style.css';
import { Game } from './game.js';

const KEY='granny-rebuild-3.settings';
const defaults={difficulty:'normal',dark:true,granny:true,voice:true,sensitivity:1,volume:.7};
let settings={...defaults};
try{settings={...defaults,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{}
const app=document.querySelector('#app');

function save(){try{localStorage.setItem(KEY,JSON.stringify(settings))}catch{}}
function menu(){
  app.innerHTML=`
    <div class="menu-bg"></div><main class="menu">
      <div class="eyebrow">QWERD GAMES · HORROR SERIES</div>
      <h1>GRANNY<br><span>REBUILD 3</span></h1>
      <p class="tagline">ПЯТЬ ЭТАЖЕЙ. ДЕСЯТКИ ДВЕРЕЙ. НИ ОДНОГО БЕЗОПАСНОГО МЕСТА.</p>
      <section class="panel">
        <label class="field-title">СЛОЖНОСТЬ</label>
        <div class="difficulty">
          <button data-diff="peaceful">Мирная</button><button data-diff="easy">Лёгкая</button><button data-diff="normal">Нормальная</button><button data-diff="hard">Сложная</button><button data-diff="nightmare">Кошмар</button>
        </div>
        <div class="setting-row"><label for="dark">Тёмная атмосфера</label><input id="dark" type="checkbox"></div>
        <div class="setting-row"><label for="granny">Бабуля охотится за игроком</label><input id="granny" type="checkbox"></div>
        <div class="setting-row"><label for="voice">Звуковые сигналы</label><input id="voice" type="checkbox"></div>
        <label class="field-title" for="sensitivity">ЧУВСТВИТЕЛЬНОСТЬ МЫШИ <b id="sens-val"></b></label>
        <input id="sensitivity" class="range" type="range" min=".3" max="2.5" step=".1">
        <label class="field-title" for="volume">ГРОМКОСТЬ <b id="volume-val"></b></label>
        <input id="volume" class="range" type="range" min="0" max="1" step=".05">
        <button id="play" class="primary">НАЧАТЬ ИГРУ</button>
        <button id="how" class="secondary">КАК ИГРАТЬ</button>
        <div id="help" class="help hidden">
          WASD — движение · мышь — обзор · Shift — бег · C — присесть<br>
          E — взять предмет, открыть дверь или взаимодействовать · Esc — пауза.<br>
          Ищи ключи, отвёртку, записки с кодами и детали механизмов. Некоторые люки доступны только после откручивания винтов. Для прохода через низкие проёмы присядь.
        </div>
      </section>
      <p class="footnote">Сначала выберись из квартиры. Потом найди один из трёх путей наружу.</p>
    </main>`;
  const q=s=>app.querySelector(s);
  app.querySelectorAll('[data-diff]').forEach(b=>{b.classList.toggle('selected',b.dataset.diff===settings.difficulty);b.onclick=()=>{settings.difficulty=b.dataset.diff;app.querySelectorAll('[data-diff]').forEach(x=>x.classList.toggle('selected',x===b));save()}});
  ['dark','granny','voice'].forEach(k=>{q('#'+k).checked=!!settings[k];q('#'+k).onchange=e=>{settings[k]=e.target.checked;save()}});
  ['sensitivity','volume'].forEach(k=>{q('#'+k).value=settings[k];const out=q(k==='sensitivity'?'#sens-val':'#volume-val');const render=()=>out.textContent=k==='sensitivity'?Number(settings[k]).toFixed(1)+'×':Math.round(settings[k]*100)+'%';render();q('#'+k).oninput=e=>{settings[k]=Number(e.target.value);render();save()}});
  q('#how').onclick=()=>q('#help').classList.toggle('hidden');
  q('#play').onclick=()=>start();
}
let game=null;
function start(){
  save();
  app.innerHTML='<div id="game-root"></div>';
  game=new Game(document.querySelector('#game-root'),settings,()=>{game?.dispose();game=null;menu()});
}
menu();
