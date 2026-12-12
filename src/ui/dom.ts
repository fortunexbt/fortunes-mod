// Required elements in the game shell and the active menu.
export function element<T extends HTMLElement=HTMLElement>(selector:string,root:ParentNode=document){
  const node=root.querySelector<T>(selector)
  if(!node)throw new Error(`Missing interface element ${selector}`)
  return node
}
