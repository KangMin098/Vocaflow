export type Task = {text:string; prompt:string; answer:string; why:string; audio?:string; art?:string}
export type Unit = {id:number; title:string; goal:string; teach:string; steps:Task[]; a:Task; b:Task; follow:string;headwords?:string[]}
