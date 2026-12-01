import fs from 'node:fs';
import path from 'node:path';
import { EXAMPLES, buildExample } from '../dist/examples.js';
const dir=path.resolve(import.meta.dirname,'../materials/projects');fs.mkdirSync(dir,{recursive:true});
for(const project of EXAMPLES)fs.writeFileSync(path.join(dir,project.id+'.ilpy'),buildExample(project.id,{name:'main',size:10}));
fs.writeFileSync(path.join(dir,'README.md'),'# Проекты ilboard\n\nГотовые проекты для исследования и изменения. Базовые упражнения учитель разбирает отдельно.\n\n'+EXAMPLES.map(item=>`- **${item.title}** — [${item.id}.ilpy](${item.id}.ilpy). ${item.description} ${item.hint}.`).join('\n')+'\n');
console.log(`Exported ${EXAMPLES.length} projects`);
