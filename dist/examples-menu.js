import { EXAMPLES } from './examples.js';
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function mountExamples(onChoose) {
  const trigger = document.querySelector('#examplesTrigger'), panel = document.querySelector('#examplesPanel'), search = document.querySelector('#examplesSearch'), list = document.querySelector('#examplesList'), filters = document.querySelector('#examplesFilters');
  let group = 'Все', selected = null;
  const groups = ['Все',...new Set(EXAMPLES.map(item=>item.group))];
  function close(focus=false) {panel.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus();}
  function render() {
    filters.innerHTML = groups.map(name=>`<button class="${group===name?'active':''}" data-group="${name}">${name}</button>`).join('');
    const query = search.value.toLocaleLowerCase().trim();
    const items = EXAMPLES.filter(item=>(group==='Все'||item.group===group)&&`${item.title} ${item.description} ${item.hint}`.toLocaleLowerCase().includes(query));
    list.innerHTML = items.map(item=>{
      const dots=item.preview.map((row,y)=>[...row].map((cell,x)=>cell==='1'?`<rect x="${x}" y="${y}" width=".8" height=".8" rx=".1"/>`:'').join('')).join('');
      return `<button class="example-option" role="option" aria-selected="${selected===item.id}" data-project="${item.id}"><span class="example-preview" style="--project-color:${item.color}"><svg viewBox="0 0 5 5" aria-hidden="true">${dots}</svg></span><span class="example-copy"><strong>${esc(item.title)}</strong><span>${esc(item.description)}</span><small>${esc(item.hint)}</small></span><svg class="example-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>`;
    }).join('') || '<p class="examples-empty">Такого проекта пока нет. Попробуй другое слово.</p>';
  }
  function open() {
    if(!panel.hidden){close();return;}
    group='Все';search.value='';render();panel.hidden=false;trigger.setAttribute('aria-expanded','true');
    const rect=trigger.getBoundingClientRect(); panel.style.left=`${Math.max(10,Math.min(innerWidth-panel.offsetWidth-10,rect.right-panel.offsetWidth))}px`;
    panel.style.top=`${Math.max(10,Math.min(innerHeight-panel.offsetHeight-10,rect.bottom+9))}px`;search.focus();
  }
  trigger.onclick=open;
  trigger.onkeydown=event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();if(panel.hidden)open();const options=[...list.querySelectorAll('[data-project]')];options[event.key==='ArrowDown'?0:options.length-1]?.focus();}};
  filters.onclick=event=>{const button=event.target.closest('[data-group]');if(button){group=button.dataset.group;render();}};
  list.onclick=event=>{const button=event.target.closest('[data-project]');if(button){selected=button.dataset.project;close();onChoose(selected);}};
  search.oninput=render;
  panel.onkeydown=event=>{
    const options=[...list.querySelectorAll('[data-project]')], index=options.indexOf(document.activeElement);
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);}
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();const step=event.key==='ArrowDown'?1:-1;const next=index<0?(step>0?0:options.length-1):(index+step+options.length)%options.length;options[next]?.focus();}
  };
  document.addEventListener('pointerdown',event=>{if(!event.target.closest('#examplesPanel,#examplesTrigger'))close();});
  window.addEventListener('resize',()=>close());
  return {close};
}
