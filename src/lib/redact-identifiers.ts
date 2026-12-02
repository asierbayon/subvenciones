const candidate = /\b(?:\d{8}[A-Z]|[XYZKLM]\d{7}[A-Z])\b/gi;
const letters = "TRWAGMYFPDXBNJZSQVHLCKE";
const isPersonalIdentifier = (value:string) => {
  const id=value.toUpperCase();
  if (/^[KLM]/.test(id)) return true; // Special personal NIFs: do not expose uncertain matches.
  const number=/^[XYZ]/.test(id) ? `${{X:"0",Y:"1",Z:"2"}[id[0]]}${id.slice(1,8)}` : id.slice(0,8);
  return letters[Number(number)%23] === id[8];
};
export const redactPersonalIdentifiers = (text:string) => text.replace(candidate,(value)=>isPersonalIdentifier(value)?"[identificador personal omitido]":value);
const containsPersonalIdentifier = (text:string) => [...text.matchAll(candidate)].some((match)=>isPersonalIdentifier(match[0]));
export const safePublicUrl = (url:string) => {
  let decoded=url;
  for(let i=0;i<3;i++) {
    if(containsPersonalIdentifier(decoded))return "";
    try {const next=decodeURIComponent(decoded);if(next===decoded)break;decoded=next;} catch {return "";}
  }
  return containsPersonalIdentifier(decoded)?"":url;
};
export const publicSourceRow = <T extends Record<string, unknown>>(row:T): T => Object.fromEntries(
  Object.entries(row).map(([key,value])=>[key,typeof value==='string'?(key.toLowerCase().includes('url')?safePublicUrl(value):redactPersonalIdentifiers(value)):value]),
) as T;
