import { readdirSync, readFileSync } from 'node:fs';
import { resolve, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export function checkBoundaries(root) {
 const walk=directory=>readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(resolve(directory,entry.name)):[resolve(directory,entry.name)]);
 const files=['apps','libs'].flatMap(directory=>walk(resolve(root,directory)));
 const projects=files.filter(file=>file.endsWith('/project.json')).map(file=>JSON.parse(readFileSync(file,'utf8')));
 const owner=file=>projects.find(project=>relative(root,file).startsWith(`${project.root}/`));
 const tag=(project,prefix)=>project.tags.find(value=>value.startsWith(`${prefix}:`))?.split(':')[1];
 const config=ts.readConfigFile(resolve(root,'tsconfig.json'),ts.sys.readFile);
 const {options}=ts.parseJsonConfigFileContent(config.config,ts.sys,root);
 const errors=[];
 for(const file of files.filter(file=>file.endsWith('.ts'))){
  const source=owner(file),sourcePath=relative(root,file),layer=sourcePath.match(/\/src\/(entities|application|infrastructure)\//)?.[1];
  for(const imported of ts.preProcessFile(readFileSync(file,'utf8'),true,true).importedFiles){
   const name=imported.fileName;
   if(layer==='entities'&&!name.startsWith('.')){errors.push(`${sourcePath}: entities cannot import ${name}`);continue}
   if(!name.startsWith('.')&&!name.startsWith('#'))continue;
   const target=ts.resolveModuleName(name,file,options,ts.sys).resolvedModule?.resolvedFileName;
   if(!target||!owner(target)){errors.push(`${sourcePath}: unresolved workspace import ${name}`);continue}
   const targetProject=owner(target),targetPath=relative(root,target);
   if(tag(source,'type')==='app')continue;
   const targetLayer=targetPath.match(/\/src\/(entities|application|infrastructure)\//)?.[1];
   if(tag(source,'scope')!==tag(targetProject,'scope'))errors.push(`${sourcePath}: cross-domain import ${name}`);
   if(tag(source,'type')==='feature'&&source!==targetProject
     &&(tag(targetProject,'type')!=='domain'||targetPath!==`${targetProject.root}/src/index.ts`))errors.push(`${sourcePath}: feature must use the domain public facade API (${name})`);
   if(layer==='entities'&&targetLayer!=='entities')errors.push(`${sourcePath}: entity depends on ${targetLayer??'public API'}`);
   if(layer==='application'&&targetLayer==='infrastructure')errors.push(`${sourcePath}: application depends on infrastructure`);
   if(layer==='infrastructure'&&targetLayer==='application')errors.push(`${sourcePath}: infrastructure depends on application`);
   if(source===targetProject&&!layer&&targetLayer==='infrastructure')errors.push(`${sourcePath}: public facade API exposes infrastructure`);
  }
 }
 return errors;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const errors=checkBoundaries(process.cwd());
 if(errors.length){console.error(errors.join('\n'));process.exitCode=1}else console.log('Nx project scopes, public APIs, and domain layers verified.');
}
